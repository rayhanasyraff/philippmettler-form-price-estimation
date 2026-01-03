/**
 * Utility functions to interact with the embedded 123FormBuilder form
 */

export interface FormField {
  name: string;
  value: string;
  type: string;
}

/**
 * Get the form iframe element
 */
export function getFormIframe(): HTMLIFrameElement | null {
  return document.querySelector('iframe[src*="123formbuilder.com"]');
}

/**
 * Listen for form field changes in real-time
 * Note: Due to CORS restrictions, direct access to iframe content may not be possible
 * This uses postMessage API to communicate with the form
 */
export function onFormFieldChange(callback: (fieldName: string, value: any) => void) {
  const handleMessage = (event: MessageEvent) => {
    if (event.origin.includes("123formbuilder.com")) {
      // Check if it's a field change event
      if (event.data.type === "fieldChange" || event.data.fieldName) {
        callback(event.data.fieldName, event.data.value);
      }
    }
  };

  window.addEventListener("message", handleMessage);

  // Return cleanup function
  return () => {
    window.removeEventListener("message", handleMessage);
  };
}

/**
 * Attempt to get all form values
 * Note: This may not work due to CORS restrictions on the iframe
 */
export function getFormValues(): Record<string, any> | null {
  const iframe = getFormIframe();
  if (!iframe || !iframe.contentWindow) {
    console.warn("Form iframe not found");
    return null;
  }

  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    const inputs = iframeDoc.querySelectorAll("input, select, textarea");
    const values: Record<string, any> = {};

    inputs.forEach((input: any) => {
      if (input.name || input.id) {
        const key = input.name || input.id;
        if (input.type === "checkbox") {
          values[key] = input.checked;
        } else if (input.type === "radio") {
          if (input.checked) {
            values[key] = input.value;
          }
        } else {
          values[key] = input.value;
        }
      }
    });

    return values;
  } catch (error) {
    console.warn("Cannot access iframe content due to CORS restrictions", error);
    // Request data via postMessage
    iframe.contentWindow.postMessage({ type: "getFormData" }, "*");
    return null;
  }
}

/**
 * Send a message to the form iframe
 */
export function sendMessageToForm(message: any) {
  const iframe = getFormIframe();
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage(message, "*");
  }
}

/**
 * Wait for form to be loaded
 */
export function waitForFormLoad(timeout = 10000): Promise<HTMLIFrameElement> {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkInterval = setInterval(() => {
      const iframe = getFormIframe();

      if (iframe) {
        clearInterval(checkInterval);
        resolve(iframe);
      } else if (Date.now() - startTime > timeout) {
        clearInterval(checkInterval);
        reject(new Error("Form load timeout"));
      }
    }, 100);
  });
}

/**
 * Monitor form submission
 */
export function onFormSubmit(callback: (data: any) => void) {
  const handleMessage = (event: MessageEvent) => {
    if (event.origin.includes("123formbuilder.com")) {
      if (event.data.type === "formSubmit" || event.data.event === "submit") {
        callback(event.data);
      }
    }
  };

  window.addEventListener("message", handleMessage);

  return () => {
    window.removeEventListener("message", handleMessage);
  };
}

/**
 * Get form field by accessing iframe DOM (may fail due to CORS)
 */
export function getFormField(fieldName: string): FormField | null {
  const iframe = getFormIframe();
  if (!iframe || !iframe.contentWindow) return null;

  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    const field = iframeDoc.querySelector(`[name="${fieldName}"]`) as HTMLInputElement;

    if (field) {
      return {
        name: field.name,
        value: field.value,
        type: field.type,
      };
    }
  } catch (error) {
    console.warn("Cannot access form field due to CORS", error);
  }

  return null;
}
