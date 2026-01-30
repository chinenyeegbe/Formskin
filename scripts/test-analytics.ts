import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { randomUUID } from 'crypto';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

async function insertFormWithFallback(supabase: any) {
  const resolveValue = (columnName: string) => {
    if (columnName.endsWith('_id')) {
      return randomUUID();
    }
    if (columnName.endsWith('_at')) {
      return new Date().toISOString();
    }
    if (columnName.includes('provider')) {
      return 'google_forms';
    }
    if (columnName.includes('source')) {
      return 'user_added';
    }
    if (columnName.includes('status')) {
      return 'active';
    }
    if (columnName.startsWith('is_')) {
      return false;
    }
    if (
      columnName.includes('count') ||
      columnName.includes('total') ||
      columnName.includes('number')
    ) {
      return 1;
    }
    if (columnName.includes('sections')) {
      return [];
    }
    if (columnName.includes('metadata')) {
      return {};
    }
    return 'test';
  };

  return insertRowWithFallback(supabase, 'forms', {}, resolveValue, 10);
}

async function insertRowWithFallback(
  supabase: any,
  table: string,
  initialPayload: Record<string, unknown>,
  resolveValue: (columnName: string) => unknown,
  maxAttempts = 8
) {
  let payload: Record<string, unknown> = { ...initialPayload };
  let lastError: any = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const result = await supabase
      .from(table)
      .insert(payload)
      .select()
      .single();

    if (!result.error && result.data) {
      return result.data;
    }

    lastError = result.error;

    if (result.error?.code === '23502') {
      const match = /column \"([^\"]+)\"/.exec(result.error.message || '');
      const columnName = match?.[1];
      if (columnName && !(columnName in payload)) {
        payload = { ...payload, [columnName]: resolveValue(columnName) };
        continue;
      }
    }

    if (result.error?.code === '23505') {
      const detail = result.error.details || result.error.message || '';
      const match = /Key \(([^)]+)\)=\(([^)]+)\)/.exec(detail);
      const columnName = match?.[1];
      if (columnName) {
        const value =
          columnName.includes('slug') || columnName.includes('code')
            ? `test-${Date.now()}`
            : resolveValue(columnName);
        payload = { ...payload, [columnName]: value };
        continue;
      }
    }

    break;
  }

  throw lastError ?? new Error('Form insert failed');
}

async function getOrCreateWorkspaceId(supabase: any) {
  const { data, error } = await supabase
    .from('workspaces')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (!error && data?.id) {
    return data.id as string;
  }

  const resolveValue = (columnName: string) => {
    if (columnName.endsWith('_id')) {
      return randomUUID();
    }
    if (columnName.endsWith('_at')) {
      return new Date().toISOString();
    }
    if (columnName.includes('owner')) {
      return randomUUID();
    }
    if (columnName.startsWith('is_')) {
      return false;
    }
    return 'Test Workspace';
  };

  const workspace = await insertRowWithFallback(
    supabase,
    'workspaces',
    {},
    resolveValue,
    10
  );

  return workspace.id as string;
}

async function getOrCreateFormEnhancementId(supabase: any, formId: string) {
  const { data, error } = await supabase
    .from('form_enhancements')
    .select('id, form_id')
    .eq('form_id', formId)
    .limit(1)
    .maybeSingle();

  if (!error && data?.id) {
    return data.id as string;
  }

  const workspaceId = await getOrCreateWorkspaceId(supabase);

  const resolveValue = (columnName: string) => {
    if (columnName.endsWith('_id')) {
      return randomUUID();
    }
    if (columnName === 'form_id') {
      return formId;
    }
    if (columnName === 'workspace_id') {
      return workspaceId;
    }
    if (columnName.endsWith('_at')) {
      return new Date().toISOString();
    }
    if (columnName.includes('status')) {
      return 'active';
    }
    if (columnName.startsWith('is_')) {
      return false;
    }
    return 'test';
  };

  const enhancement = await insertRowWithFallback(
    supabase,
    'form_enhancements',
    { form_id: formId, workspace_id: workspaceId, status: 'active' },
    resolveValue,
    10
  );

  return enhancement.id as string;
}

async function insertFormWithDatabaseUrl(databaseUrl: string) {
  const sql: any = postgres(databaseUrl, { max: 1 });

  try {
    const columns = await sql`
      select column_name, is_nullable, column_default, data_type, udt_name
      from information_schema.columns
      where table_schema = 'public' and table_name = 'forms'
      order by ordinal_position
    `;

    const foreignKeys = await sql`
      select kcu.column_name
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu
        on tc.constraint_name = kcu.constraint_name
        and tc.table_schema = kcu.table_schema
      where tc.table_schema = 'public'
        and tc.table_name = 'forms'
        and tc.constraint_type = 'FOREIGN KEY'
    `;

    const foreignKeyColumns = new Set(
      (foreignKeys as Array<{ column_name: string }>).map(
        (row) => row.column_name
      )
    );

    const requiredColumns = (columns as Array<any>).filter(
      (col: any) =>
        col.is_nullable === 'NO' &&
        col.column_default == null &&
        col.column_name !== 'id'
    );

    const blockedRequired = requiredColumns.filter((col: any) =>
      foreignKeyColumns.has(col.column_name)
    );

    if (blockedRequired.length > 0) {
      return null;
    }

    if (requiredColumns.length === 0) {
      const rows = await sql`
        insert into public.forms default values returning id
      `;
      return (rows as Array<{ id: string }>)[0]?.id ?? null;
    }

    const columnNames = requiredColumns.map(
      (col: any) => `"${col.column_name}"`
    );
    const valueLiterals = requiredColumns.map((col: any) => {
      if (col.data_type === 'uuid') {
        return 'gen_random_uuid()';
      }
      if (col.data_type === 'text' || col.data_type === 'character varying') {
        return `'test'`;
      }
      if (col.data_type === 'boolean') {
        return 'false';
      }
      if (
        col.data_type === 'integer' ||
        col.data_type === 'bigint' ||
        col.data_type === 'smallint' ||
        col.udt_name === 'int4' ||
        col.udt_name === 'int8' ||
        col.udt_name === 'int2'
      ) {
        return '1';
      }
      if (
        col.data_type === 'timestamp with time zone' ||
        col.data_type === 'timestamp without time zone'
      ) {
        return 'now()';
      }
      if (col.data_type === 'json' || col.data_type === 'jsonb') {
        return `'{}'::jsonb`;
      }
      return `'test'`;
    });

    const insertSql = `
      insert into public.forms (${columnNames.join(', ')})
      values (${valueLiterals.join(', ')})
      returning id
    `;

    const rows = await sql.unsafe(insertSql);
    return (rows as Array<{ id: string }>)[0]?.id ?? null;
  } finally {
    await sql.end({ timeout: 2 });
  }
}

async function insertFormWithOpenApi(
  supabaseUrl: string,
  serviceKey: string,
  supabase: any
) {
  const response = await fetch(`${supabaseUrl}/rest/v1/`, {
    headers: {
      Accept: 'application/openapi+json',
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`
    }
  });

  if (!response.ok) {
    return null;
  }

  let spec: any = null;

  try {
    spec = await response.json();
  } catch {
    return null;
  }

  const schemas = spec?.components?.schemas ?? {};
  const schemaKey =
    Object.keys(schemas).find((key) => key.endsWith('.forms')) ||
    Object.keys(schemas).find((key) => key === 'forms');
  const schema = schemaKey ? schemas[schemaKey] : null;

  if (!schema?.properties) {
    return null;
  }

  const required = Array.isArray(schema.required) ? schema.required : [];
  const payload: Record<string, unknown> = {};

  for (const field of required) {
    if (field === 'id') {
      payload[field] = randomUUID();
      continue;
    }

    const property = schema.properties[field];

    if (!property) {
      continue;
    }

    if (field.endsWith('_id')) {
      payload[field] = randomUUID();
      continue;
    }

    if (property.type === 'string') {
      if (property.format === 'date-time') {
        payload[field] = new Date().toISOString();
      } else if (property.format === 'uuid') {
        payload[field] = randomUUID();
      } else {
        payload[field] = 'test';
      }
      continue;
    }

    if (property.type === 'integer' || property.type === 'number') {
      payload[field] = 1;
      continue;
    }

    if (property.type === 'boolean') {
      payload[field] = false;
      continue;
    }

    if (property.type === 'array') {
      payload[field] = [];
      continue;
    }

    if (property.type === 'object') {
      payload[field] = {};
      continue;
    }

    payload[field] = 'test';
  }

  if (Object.keys(payload).length === 0) {
    return null;
  }

  const result = await supabase.from('forms').insert(payload).select().single();

  if (result.error || !result.data) {
    return null;
  }

  return result.data;
}

async function main() {
  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  let formId: string | null = null;
  let createdForm = false;

  const databaseUrl = process.env.DATABASE_URL;

  try {
    const createdFormRow = await insertFormWithFallback(supabase);
    formId = createdFormRow.id as string;
    createdForm = true;
  } catch (error) {
    const { data, error: selectError } = await supabase
      .from('forms')
      .select('id')
      .limit(1)
      .maybeSingle();

    if (selectError || !data?.id) {
      const openApiForm = await insertFormWithOpenApi(
        supabaseUrl,
        supabaseServiceKey,
        supabase
      );
      if (openApiForm?.id) {
        formId = openApiForm.id as string;
        createdForm = true;
        return;
      }

      if (databaseUrl) {
        const insertedId = await insertFormWithDatabaseUrl(databaseUrl);
        if (insertedId) {
          formId = insertedId;
          createdForm = true;
          return;
        }
      }

      console.error('Form insert failed', error);
      process.exit(1);
    } else {
      formId = data.id as string;
    }
  }

  const eventsPayload = [
    {
      form_id: formId,
      session_id: `session_${Date.now()}`,
      event_type: 'page_view',
      step_index: null,
      question_id: null,
      metadata: { page: '/f/test' },
      timestamp: new Date().toISOString()
    },
    {
      form_id: formId,
      session_id: `session_${Date.now() + 1}`,
      event_type: 'view_question',
      step_index: 0,
      question_id: 'q1',
      metadata: { label: 'First question' },
      timestamp: new Date().toISOString()
    },
    {
      form_id: formId,
      session_id: `session_${Date.now() + 2}`,
      event_type: 'submit',
      step_index: 2,
      question_id: 'q3',
      metadata: { completed: true },
      timestamp: new Date().toISOString()
    }
  ];

  let usedTable: 'analytics_events' | 'analytics' | 'form_events' | null = null;

  const minimalEvents = eventsPayload.map((e) => ({
    form_id: e.form_id,
    event_type: e.event_type,
    session_id: e.session_id,
    timestamp: e.timestamp,
    metadata: e.metadata
  }));

  let insertEvents: any = await supabase
    .from('analytics_events')
    .insert(minimalEvents)
    .select();

  if (insertEvents.error && insertEvents.error.code === 'PGRST205') {
    const legacyEvents = eventsPayload.map((e) => ({
      form_id: e.form_id,
      event: e.event_type,
      anonymous_id: e.session_id,
      metadata: e.metadata
    }));

    const legacyInsert = await supabase
      .from('analytics')
      .insert(legacyEvents)
      .select();
    if (!legacyInsert.error) {
      insertEvents = legacyInsert;
      usedTable = 'analytics';
    } else if (legacyInsert.error?.code === 'PGRST205') {
      const enhancementId = await getOrCreateFormEnhancementId(
        supabase,
        formId
      );
      const resolveFormEventValue = (columnName: string, eventType: string) => {
        if (columnName === 'event_type') {
          return eventType;
        }
        if (columnName === 'form_enhancement_id') {
          return enhancementId;
        }
        if (columnName.endsWith('_id')) {
          return randomUUID();
        }
        if (columnName.endsWith('_at')) {
          return new Date().toISOString();
        }
        if (columnName.includes('status')) {
          return 'active';
        }
        if (columnName.startsWith('is_')) {
          return false;
        }
        return 'test';
      };

      const insertedRows: any[] = [];
      let formEventsError: any = null;

      for (const eventType of ['page_view', 'view_question', 'submit']) {
        try {
          const row = await insertRowWithFallback(
            supabase,
            'form_events',
            { form_enhancement_id: enhancementId, event_type: eventType },
            (columnName) => resolveFormEventValue(columnName, eventType),
            10
          );
          insertedRows.push(row);
        } catch (error) {
          formEventsError = error;
          break;
        }
      }

      if (!formEventsError) {
        insertEvents = { data: insertedRows, error: null };
        usedTable = 'form_events';
      } else {
        insertEvents = { data: null, error: formEventsError };
      }
    }
  } else if (!insertEvents.error) {
    usedTable = 'analytics_events';
  }

  if (insertEvents.error) {
    console.error('Analytics insert failed', insertEvents.error);
    if (createdForm) {
      await supabase.from('forms').delete().eq('id', formId);
    }
    process.exit(1);
  }

  let selectEvents;
  if (usedTable === 'analytics_events') {
    selectEvents = await supabase
      .from('analytics_events')
      .select('*')
      .eq('form_id', formId)
      .order('timestamp', { ascending: true });
  } else if (usedTable === 'form_events') {
    const enhancementId = await getOrCreateFormEnhancementId(supabase, formId);
    selectEvents = await supabase
      .from('form_events')
      .select('*')
      .eq('form_enhancement_id', enhancementId)
      .order('created_at', { ascending: true });
  } else {
    selectEvents = await supabase
      .from('analytics')
      .select('*')
      .eq('form_id', formId)
      .order('created_at', { ascending: true });
  }

  if (selectEvents.error) {
    console.error('Analytics select failed', selectEvents.error);
    await supabase.from('analytics_events').delete().eq('form_id', formId);
    if (createdForm) {
      await supabase.from('forms').delete().eq('id', formId);
    }
    process.exit(1);
  }

  const total = (selectEvents.data || []).length;
  const submits =
    usedTable === 'analytics_events'
      ? (selectEvents.data || []).filter((e: any) => e.event_type === 'submit').length
      : usedTable === 'form_events'
        ? (selectEvents.data || []).filter((e: any) => e.event_type === 'submit').length
        : (selectEvents.data || []).filter((e: any) => e.event === 'submit').length;

  console.log(JSON.stringify({ formId, totalEvents: total, submitEvents: submits }));

  if (usedTable === 'analytics_events') {
    await supabase.from('analytics_events').delete().eq('form_id', formId);
  } else if (usedTable === 'form_events') {
    const enhancementId = await getOrCreateFormEnhancementId(supabase, formId);
    await supabase.from('form_events').delete().eq('form_enhancement_id', enhancementId);
    await supabase.from('form_enhancements').delete().eq('id', enhancementId);
  } else {
    await supabase.from('analytics').delete().eq('form_id', formId);
  }
  if (createdForm) {
    await supabase.from('forms').delete().eq('id', formId);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
