import { useState, useRef, useEffect } from "react";
import "./index.css";

interface FormField {
  id: string;
  name: string;
  type: string;
  label: string;
  value: any;
}

export function App() {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [fieldInventory, setFieldInventory] = useState<FormField[]>([]);
  const [isFormLoaded, setIsFormLoaded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // Listen for messages from the injected form monitor
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;

      if (data && data.type === 'formFieldInventory') {
        console.log(`📋 Received field inventory:`, data.fields);
        setFieldInventory(data.fields);

        // Also update formData with initial values
        const initialData: Record<string, any> = {};
        data.fields.forEach((field: FormField) => {
          initialData[field.name] = field.value;
        });
        setFormData(initialData);
      } else if (data && data.type === 'formFieldChange') {
        console.log(`✅ Real-time field update: ${data.label || data.fieldName} = ${data.value}`);

        setFormData((prev) => ({
          ...prev,
          [data.fieldName]: data.value,
        }));

        // Update the field inventory too
        setFieldInventory((prev) =>
          prev.map(field =>
            field.name === data.fieldName
              ? { ...field, value: data.value }
              : field
          )
        );
      } else {
        // Log other messages for debugging
        console.log("📩 Other message:", data);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const handleIframeLoad = () => {
    console.log("✅ Form iframe loaded");
    setIsFormLoaded(true);

    // Try to access iframe and attach listeners after a delay
    setTimeout(() => {
      try {
        const iframe = iframeRef.current;
        if (iframe && iframe.contentDocument) {
          const inputs = iframe.contentDocument.querySelectorAll("input, select, textarea");
          console.log(`✅ Found ${inputs.length} form fields`);

          inputs.forEach((input: any) => {
            ["input", "change"].forEach((eventType) => {
              input.addEventListener(eventType, (e: any) => {
                const fieldName = e.target.name || e.target.id;
                const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
                console.log(`✏️ ${fieldName} = ${value}`);
                setFormData((prev) => ({ ...prev, [fieldName]: value }));
              });
            });
          });
        }
      } catch (error) {
        console.log("Cannot access iframe due to CORS (expected)");
      }
    }, 2000);
  };

  const getFormValues = () => {
    try {
      const iframe = iframeRef.current;
      if (iframe && iframe.contentDocument) {
        const inputs = iframe.contentDocument.querySelectorAll("input, select, textarea");
        const values: Record<string, any> = {};

        inputs.forEach((input: any) => {
          const name = input.name || input.id;
          if (name) {
            values[name] = input.type === "checkbox" ? input.checked : input.value;
          }
        });

        setFormData(values);
        console.log("📊 Form values:", values);
      }
    } catch (error) {
      console.log("Cannot access iframe (CORS). Data will be captured via events.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4 text-foreground">
            Form Price Estimation
          </h1>
          <p className="text-muted-foreground mb-4">
            Fill out the form below to get your estimate
          </p>
        </div>

        {/* Debug Panel */}
        <div className="mb-6 p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Form Field Inventory</h2>
            <div className="flex gap-2">
              <span className="text-sm px-3 py-1 bg-background rounded">
                {isFormLoaded ? "✅ Loaded" : "⏳ Loading..."}
              </span>
              <span className="text-sm px-3 py-1 bg-background rounded">
                {fieldInventory.length} fields
              </span>
            </div>
          </div>

          {fieldInventory.length > 0 ? (
            <div className="mt-3 overflow-auto">
              <table className="w-full text-sm bg-background rounded border">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-2 border-b">Label</th>
                    <th className="text-left p-2 border-b">Field ID</th>
                    <th className="text-left p-2 border-b">Type</th>
                    <th className="text-left p-2 border-b">Current Value</th>
                  </tr>
                </thead>
                <tbody>
                  {fieldInventory.map((field, index) => (
                    <tr key={field.id || index} className="border-b last:border-b-0">
                      <td className="p-2 font-medium">
                        {field.label || <span className="text-muted-foreground italic">No label</span>}
                      </td>
                      <td className="p-2 font-mono text-xs text-muted-foreground">
                        {field.id}
                      </td>
                      <td className="p-2">
                        <span className="px-2 py-1 bg-muted rounded text-xs">
                          {field.type}
                        </span>
                      </td>
                      <td className="p-2 max-w-xs truncate">
                        {field.value === '' ? (
                          <span className="text-muted-foreground italic">empty</span>
                        ) : field.value === null ? (
                          <span className="text-muted-foreground italic">null</span>
                        ) : field.type === 'checkbox' || field.type === 'radio' ? (
                          <span className={field.value ? "text-green-600" : "text-muted-foreground"}>
                            {field.value ? '✓ checked' : '☐ unchecked'}
                          </span>
                        ) : (
                          String(field.value)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-3 p-6 bg-background rounded border border-dashed">
              <p className="text-sm text-muted-foreground text-center">
                Waiting for form fields to load...
              </p>
            </div>
          )}

          {/* JSON View Toggle */}
          {fieldInventory.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold mb-2">
                📊 View as JSON
              </summary>
              <pre className="text-xs bg-background p-3 rounded overflow-auto max-h-64 border">
                {JSON.stringify(formData, null, 2)}
              </pre>
            </details>
          )}
        </div>

        {/* Form Container - Using iframe with proxy */}
        <div className="w-full max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
          <iframe
            ref={iframeRef}
            src="/form-proxy/6917837/personal-painting-form"
            width="100%"
            height="1200"
            style={{ border: "none", display: "block" }}
            title="Price Estimation Form"
            onLoad={handleIframeLoad}
          />
        </div>

        {/* Instructions */}
        <div className="mt-8 p-4 bg-blue-100 border border-blue-400 rounded text-sm">
          <p className="font-semibold mb-2">ℹ️ Form loaded via Vite proxy</p>
          <p className="mb-2">
            The form is displayed in an iframe loaded through the Vite proxy to bypass CORS restrictions.
          </p>
          <p className="text-xs mt-2">
            Check the browser console (F12) for all form messages and events.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
