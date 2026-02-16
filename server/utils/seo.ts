import { storage } from '../storage.js';

/**
 * Injects dynamic meta tags into the HTML for shared form pages.
 * 
 * @param html The original HTML content
 * @param path The request path
 * @returns The HTML with injected meta tags, or the original HTML if no injection is needed
 */
export async function injectMetaTags(html: string, path: string): Promise<string> {
    // Check if this is a shared form route
    // Matches /f/:id or /form/:id
    const match = path.match(/^\/(?:f|form)\/([a-zA-Z0-9-]+)$/);

    if (!match) {
        return html;
    }

    const idOrShortCode = match[1];

    try {
        // Try to find the form
        let form = await storage.getForm(idOrShortCode);

        // If not found by ID, try by beautified URL (short code)
        if (!form) {
            // The short code in the URL is just the code, e.g. "abc", but stored as "/f/abc"
            const beautifiedUrl = `/f/${idOrShortCode}`;
            form = await storage.getFormByBeautifiedUrl(beautifiedUrl);
        }

        // Check older /form/ format too if needed
        if (!form) {
            const beautifiedUrl = `/form/${idOrShortCode}`;
            form = await storage.getFormByBeautifiedUrl(beautifiedUrl);
        }

        if (!form) {
            return html;
        }

        // Prepare metadata
        const title = form.title || 'Untitled Form';
        const description = form.description || 'Please complete this form.';
        const url = `https://fyll.cc${path}`; // Ensure generic domain or use env var

        // Replace title
        let newHtml = html.replace(
            /<title>.*?<\/title>/,
            `<title>${escapeHtml(title)} - Fyll</title>`
        );

        // Helper to replace or add meta tag
        const replaceMeta = (nameOrProperty: string, value: string, isProperty = false) => {
            const attribute = isProperty ? 'property' : 'name';
            const quote = '"';
            const regex = new RegExp(`<meta\\s+${attribute}=${quote}${nameOrProperty}${quote}\\s+content=${quote}.*?${quote}\\s*\\/?>`, 'i');
            const newTag = `<meta ${attribute}="${nameOrProperty}" content="${escapeHtml(value)}" />`;

            if (regex.test(newHtml)) {
                newHtml = newHtml.replace(regex, newTag);
            } else {
                // specific insertion point if not found matching could be messy, 
                // but typically we replace generic ones. 
                // If not found, we insert in <head>.
                newHtml = newHtml.replace('</head>', `  ${newTag}\n</head>`);
            }
        };

        replaceMeta('title', `${title} - Fyll`);
        replaceMeta('description', description);

        // OpenGraph
        replaceMeta('og:title', title, true);
        replaceMeta('og:description', description, true);
        replaceMeta('og:url', url, true);
        replaceMeta('og:type', 'website', true);
        // We could add og:image if we had a screenshot service or theme image
        // For now we keep the default or maybe use a specific theme asset?
        // Let's stick to default og:image from the base HTML if we don't have a specific one.

        // Twitter
        replaceMeta('twitter:title', title);
        replaceMeta('twitter:description', description);

        return newHtml;

    } catch (error) {
        console.error('Error injecting meta tags:', error);
        return html;
    }
}

function escapeHtml(unsafe: string): string {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
