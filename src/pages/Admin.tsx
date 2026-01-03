import { useState, useEffect } from "react";
import { FormEmbed } from "../components/FormEmbed";

interface FormField {
  id: string;
  name: string;
  type: string;
  label: string;
  value: any;
}

export function Admin() {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [fieldInventory, setFieldInventory] = useState<FormField[]>([]);
  const [isFormLoaded, setIsFormLoaded] = useState(false);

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
        setIsFormLoaded(true);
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
      } else if (data && data.type === 'formCleared') {
        console.log('🗑️ Form cleared event received!');
        console.log('Current formData keys:', Object.keys(formData));

        // Reset all values to empty
        const clearedData: Record<string, any> = {};
        Object.keys(formData).forEach(key => {
          clearedData[key] = '';
        });

        console.log('Setting formData to:', clearedData);
        setFormData(clearedData);

        // Update field inventory
        setFieldInventory((prev) => {
          const updated = prev.map(field => ({ ...field, value: '' }));
          console.log('Updated field inventory to empty values');
          return updated;
        });
      } else {
        // Log other messages for debugging
        console.log("📩 Other message:", data);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []); // Empty dependency array - only set up listener once

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4 text-foreground">
            Admin - Form Field Monitor
          </h1>
          <p className="text-muted-foreground mb-4">
            Real-time monitoring of all form fields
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

        {/* Form Container */}
        <FormEmbed />

        {/* Instructions */}
        <div className="mt-8 p-4 bg-blue-100 border border-blue-400 rounded text-sm">
          <p className="font-semibold mb-2">ℹ️ Admin Panel</p>
          <p className="mb-2">
            This page shows real-time monitoring of all form fields. Use this to debug and see what data is being captured.
          </p>
          <p className="text-xs mt-2">
            Check the browser console (F12) for all form messages and events.
          </p>
        </div>
      </div>
    </div>
  );
}
