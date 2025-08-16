(function() {
  'use strict';
  
  // FormFlow Embed SDK
  window.FormFlow = window.FormFlow || {};
  
  /**
   * Embed a FormFlow form in a container
   * @param {string} formId - The form ID to embed
   * @param {Object} options - Embed options
   * @param {string} options.container - CSS selector for container element
   * @param {string} options.theme - Theme color name (optional)
   * @param {string} options.height - Height of the embed (default: '600px')
   * @param {boolean} options.autoResize - Auto-resize to content (default: true)
   */
  window.FormFlow.embed = function(formId, options) {
    options = options || {};
    
    const container = typeof options.container === 'string' 
      ? document.querySelector(options.container)
      : options.container;
      
    if (!container) {
      console.error('FormFlow: Container element not found');
      return;
    }
    
    if (!formId) {
      console.error('FormFlow: Form ID is required');
      return;
    }
    
    // Build embed URL
    const baseUrl = window.location.origin;
    const params = new URLSearchParams({
      embed: 'true'
    });
    
    if (options.theme) {
      params.append('theme', options.theme);
    }
    
    const embedUrl = `${baseUrl}/form/${formId}?${params.toString()}`;
    
    // Create iframe
    const iframe = document.createElement('iframe');
    iframe.src = embedUrl;
    iframe.style.width = '100%';
    iframe.style.height = options.height || '600px';
    iframe.style.border = 'none';
    iframe.style.borderRadius = '8px';
    iframe.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)';
    iframe.allowTransparency = true;
    iframe.scrolling = 'no';
    
    // Auto-resize functionality
    if (options.autoResize !== false) {
      window.addEventListener('message', function(event) {
        if (event.origin !== baseUrl) return;
        
        if (event.data.type === 'formflow-resize' && event.data.formId === formId) {
          iframe.style.height = event.data.height + 'px';
        }
        
        if (event.data.type === 'formflow-submitted' && event.data.formId === formId) {
          // Form submitted - you can add custom handling here
          if (options.onSubmit) {
            options.onSubmit(event.data);
          }
        }
      });
    }
    
    // Clear container and add iframe
    container.innerHTML = '';
    container.appendChild(iframe);
    
    return iframe;
  };
  
  /**
   * Create a popup modal with the form
   * @param {string} formId - The form ID to show
   * @param {Object} options - Modal options
   */
  window.FormFlow.modal = function(formId, options) {
    options = options || {};
    
    // Create modal backdrop
    const backdrop = document.createElement('div');
    backdrop.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(0, 0, 0, 0.75);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    `;
    
    // Create modal content
    const modal = document.createElement('div');
    modal.style.cssText = `
      background: white;
      border-radius: 12px;
      width: 100%;
      max-width: 600px;
      max-height: 80vh;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      position: relative;
    `;
    
    // Create close button
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '×';
    closeButton.style.cssText = `
      position: absolute;
      top: 15px;
      right: 15px;
      background: rgba(0, 0, 0, 0.1);
      border: none;
      border-radius: 50%;
      width: 30px;
      height: 30px;
      font-size: 18px;
      font-weight: bold;
      cursor: pointer;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    
    // Close modal function
    const closeModal = function() {
      document.body.removeChild(backdrop);
      document.body.style.overflow = '';
    };
    
    closeButton.addEventListener('click', closeModal);
    backdrop.addEventListener('click', function(e) {
      if (e.target === backdrop) closeModal();
    });
    
    // Embed form in modal
    window.FormFlow.embed(formId, {
      container: modal,
      theme: options.theme,
      height: '70vh',
      autoResize: true,
      onSubmit: function(data) {
        if (options.onSubmit) {
          options.onSubmit(data);
        }
        // Auto-close modal after submission
        setTimeout(closeModal, 2000);
      }
    });
    
    modal.appendChild(closeButton);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';
    
    return { close: closeModal };
  };
  
})();