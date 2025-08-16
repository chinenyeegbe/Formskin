# FormFlow Embed Guide

FormFlow provides multiple ways to embed your forms on websites, blogs, or applications.

## Embed Options

### 1. Iframe Embed (Simple)
The iframe method is the easiest way to embed a form. It works on any website without requiring JavaScript knowledge.

```html
<iframe 
  src="https://your-domain.com/form/FORM_ID?theme=indigo&embed=true" 
  width="100%" 
  height="600" 
  frameborder="0" 
  style="border: 1px solid #e5e7eb; border-radius: 8px;">
</iframe>
```

**Features:**
- ✅ Works on any website
- ✅ No JavaScript required
- ✅ Sandboxed for security
- ❌ Limited customization
- ❌ Fixed height

### 2. JavaScript Widget (Advanced)
The JavaScript widget provides more control and responsive behavior.

```html
<div id="formflow-FORM_ID"></div>
<script>
(function() {
  var script = document.createElement('script');
  script.src = 'https://your-domain.com/embed.js';
  script.onload = function() {
    FormFlow.embed('FORM_ID', {
      container: '#formflow-FORM_ID',
      theme: 'indigo',
      height: '600px',
      autoResize: true
    });
  };
  document.head.appendChild(script);
})();
</script>
```

**Features:**
- ✅ Auto-resize to content
- ✅ Custom event handling
- ✅ Responsive design
- ✅ Better user experience
- ❌ Requires JavaScript

### 3. Modal Popup
Display forms in a popup modal overlay.

```html
<button onclick="showFormModal()">Open Form</button>

<script src="https://your-domain.com/embed.js"></script>
<script>
function showFormModal() {
  FormFlow.modal('FORM_ID', {
    theme: 'indigo',
    onSubmit: function(data) {
      alert('Form submitted successfully!');
    }
  });
}
</script>
```

## URL Parameters

You can customize the form behavior using URL parameters:

- `theme`: Color theme (indigo, blue, green, red, etc.)
- `embed=true`: Optimizes the form for embedding (removes navigation)

Example: `https://your-domain.com/form/123?theme=blue&embed=true`

## JavaScript SDK Reference

### FormFlow.embed(formId, options)

Embeds a form in a container element.

**Parameters:**
- `formId` (string): The form ID to embed
- `options` (object): Configuration options
  - `container` (string|Element): CSS selector or DOM element for the container
  - `theme` (string): Color theme name
  - `height` (string): Height of the embed (default: '600px')
  - `autoResize` (boolean): Auto-resize to content (default: true)
  - `onSubmit` (function): Callback when form is submitted

**Returns:** The iframe element

### FormFlow.modal(formId, options)

Opens a form in a modal popup.

**Parameters:**
- `formId` (string): The form ID to display
- `options` (object): Configuration options
  - `theme` (string): Color theme name
  - `onSubmit` (function): Callback when form is submitted

**Returns:** Object with `close()` method

## Events

The embed system sends messages to the parent window:

### formflow-resize
Sent when the form height changes (for auto-resize).

```javascript
window.addEventListener('message', function(event) {
  if (event.data.type === 'formflow-resize') {
    console.log('Form height:', event.data.height);
  }
});
```

### formflow-submitted
Sent when the form is successfully submitted.

```javascript
window.addEventListener('message', function(event) {
  if (event.data.type === 'formflow-submitted') {
    console.log('Form submitted:', event.data.formId);
  }
});
```

## Best Practices

1. **Choose the Right Method:**
   - Use iframe for simple embeds
   - Use JavaScript widget for better UX
   - Use modal for calls-to-action

2. **Height Considerations:**
   - Set appropriate height for iframes
   - Enable autoResize for JavaScript widgets
   - Consider mobile devices

3. **Styling:**
   - Match the theme to your brand
   - Test on different devices
   - Consider your site's color scheme

4. **Performance:**
   - The embed.js file is cached for 1 hour
   - Forms load asynchronously
   - Minimal impact on page load speed

## Troubleshooting

### Form Not Loading
- Check that the form ID is correct
- Verify the domain is accessible
- Check browser console for errors

### Height Issues
- Enable autoResize for dynamic content
- Set a minimum height for iframes
- Test on different screen sizes

### Theme Not Applied
- Ensure theme parameter is spelled correctly
- Check available theme names
- Theme changes may take a moment to apply

## Security

- Forms are served over HTTPS
- Iframe sandbox prevents malicious scripts
- No sensitive data is exposed in URLs
- Form submissions are validated server-side