export async function sendWelcomeEmail(firstName: string, email: string) {
    if (!process.env.ZEPTO_API_KEY) {
        console.warn(`[Email Skipped] Missing ZEPTO_API_KEY. Would have sent Welcome email to: ${email}`);
        return;
    }

    const name = firstName || 'there';
    const dashboardLink = 'https://fyll.cc/dashboard';
    const logoUrl = 'https://fyll.cc/logo.svg';

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<title>Welcome to Fyll</title>
</head>
<body style="margin:0; padding:0; background-color:#FAFAF7; font-family:'Inter', Arial, Helvetica, sans-serif;">

<table width="100%" cellpadding="0" cellspacing="0" border="0" style="padding:60px 20px;">
<tr>
<td align="center">

<table width="600" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff; border-radius:12px; padding:48px; box-shadow:0 10px 30px rgba(0,0,0,0.04);">

<tr>
<td align="center" style="padding-bottom:32px;">
<img src="${logoUrl}" alt="Fyll" width="64" height="64" style="display:block; border:none;" />
</td>
</tr>

<tr>
<td align="center" style="padding-bottom:16px;">
<h1 style="margin:0; font-size:28px; color:#0E0F12; line-height:1.3;">
Turn Google Forms into<br>
<span style="color:#0F766E;">forms people actually complete</span>
</h1>
</td>
</tr>

<tr>
<td align="center" style="font-size:16px; color:#4b5563; padding:24px 0 32px 0; line-height:1.6;">
Hi ${name},<br><br>
You're ready to increase response rates with cleaner design,
one-question-per-screen flow, and shareable fyll.cc links.
</td>
</tr>

<tr>
<td align="left" style="font-size:15px; color:#4b5563; line-height:1.8; padding-bottom:32px;">
<strong style="color:#0E0F12;">How it works:</strong><br>
<ol style="margin-top: 8px; padding-left: 20px;">
  <li>Paste your Google Form URL</li>
  <li>Customize your theme</li>
  <li>Share and collect more responses</li>
</ol>
</td>
</tr>

<tr>
<td align="center" style="padding-bottom:32px;">
<a href="${dashboardLink}"
style="
background-color: #0F766E;
color:#ffffff;
text-decoration:none;
padding:16px 36px;
border-radius:8px;
display:inline-block;
font-size:16px;
font-weight:bold;">
Get More Responses
</a>
</td>
</tr>

<tr>
<td align="center" style="font-size:14px; color:#6b7280;">
86% more responses. No credit card required.
</td>
</tr>

<tr>
<td align="center" style="padding-top:40px; font-size:12px; color:#9ca3af;">
© ${new Date().getFullYear()} Fyll.cc<br>
Beautiful forms. Better completion rates.
</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
`;

    try {
        const response = await fetch('https://api.zeptomail.com/v1.1/email', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'Authorization': process.env.ZEPTO_API_KEY as string
            },
            body: JSON.stringify({
                from: {
                    address: 'welcome@fyll.cc',
                    name: 'Fyll'
                },
                to: [
                    {
                        email_address: {
                            address: email,
                            name: name
                        }
                    }
                ],
                subject: 'Welcome to Fyll!',
                htmlbody: htmlContent
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Error sending welcome email from ZeptoMail:', errorText);
        } else {
            const data = await response.json();
            console.log('Welcome email sent successfully via ZeptoMail:', data);
        }
    } catch (error) {
        console.error('Failed to send welcome email:', error);
    }
}

export async function sendFormArchivedEmail(email: string, formTitle: string) {
    if (!process.env.ZEPTO_API_KEY) {
        console.warn(`[Email Skipped] Missing ZEPTO_API_KEY. Would have sent Form Archived email to: ${email}`);
        return;
    }

    const dashboardLink = 'https://fyll.cc/dashboard';
    const htmlContent = `
<!DOCTYPE html>
<html>
<body style="font-family:'Inter', Arial, sans-serif; color:#4b5563; line-height:1.6; padding:20px;">
<h2 style="color:#0E0F12;">Form Auto-Archived</h2>
<p>Hi there,</p>
<p>Because your account is on the Free tier and has reached the active form limit, your oldest form "<strong>${formTitle}</strong>" has been automatically archived to make room for your new form.</p>
<p>Archived forms no longer accept new submissions but their existing data is safe.</p>
<p>To keep all your forms active simultaneously and remove the Fyll watermark, please upgrade to our Premium plan.</p>
<br>
<a href="${dashboardLink}" style="background-color: #0F766E; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:6px; display:inline-block; font-weight:bold;">Manage Forms & Upgrade</a>
</body>
</html>
`;

    try {
        const response = await fetch('https://api.zeptomail.com/v1.1/email', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'Authorization': process.env.ZEPTO_API_KEY as string
            },
            body: JSON.stringify({
                from: { address: 'notifications@fyll.cc', name: 'Fyll Notifications' },
                to: [{ email_address: { address: email } }],
                subject: 'Your Fyll Form was Auto-Archived',
                htmlbody: htmlContent
            })
        });
        if (!response.ok) console.error('Error sending archived email:', await response.text());
    } catch (error) {
        console.error('Failed to send archived email:', error);
    }
}

export async function sendSubscriptionConfirmEmail(email: string, plan: string) {
    if (!process.env.ZEPTO_API_KEY) return;

    const htmlContent = `
<!DOCTYPE html>
<html>
<body style="font-family:'Inter', Arial, sans-serif; color:#4b5563; line-height:1.6; padding:20px;">
<h2 style="color:#0E0F12;">Welcome to Fyll Premium!</h2>
<p>Hi there,</p>
<p>Thank you for upgrading to the <strong>${plan}</strong> plan.</p>
<p>Your account has been upgraded successfully. The Fyll watermark has been removed from all of your forms, and you can now create unlimited active forms.</p>
<br>
<a href="https://fyll.cc/dashboard" style="background-color: #0F766E; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:6px; display:inline-block; font-weight:bold;">Go to Dashboard</a>
</body>
</html>
`;

    try {
        const response = await fetch('https://api.zeptomail.com/v1.1/email', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'Authorization': process.env.ZEPTO_API_KEY as string
            },
            body: JSON.stringify({
                from: { address: 'billing@fyll.cc', name: 'Fyll' },
                to: [{ email_address: { address: email } }],
                subject: 'Your Fyll Premium Subscription is Active',
                htmlbody: htmlContent
            })
        });
        if (!response.ok) console.error('Error sending subscription email:', await response.text());
    } catch (error) {
        console.error('Failed to send subscription confirmation email:', error);
    }
}
