import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "path"
import zlib from "zlib"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    proxy: {
      '/form-proxy': {
        target: 'https://form.123formbuilder.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/form-proxy/, ''),
        selfHandleResponse: true,
        configure: (proxy, options) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            // Modify headers to make it look like request is coming from the form's domain
            proxyReq.setHeader('referer', 'https://form.123formbuilder.com/');
            proxyReq.setHeader('origin', 'https://form.123formbuilder.com');
          });

          proxy.on('proxyRes', (proxyRes, req, res) => {
            const contentType = proxyRes.headers['content-type'] || '';
            const contentEncoding = proxyRes.headers['content-encoding'] || '';

            // Only inject script for HTML responses
            if (contentType.includes('text/html')) {
              let body = Buffer.from('');

              proxyRes.on('data', (chunk) => {
                body = Buffer.concat([body, chunk]);
              });

              proxyRes.on('end', () => {
                // Decompress if needed
                let htmlString;
                try {
                  if (contentEncoding.includes('gzip')) {
                    htmlString = zlib.gunzipSync(body).toString('utf-8');
                  } else if (contentEncoding.includes('deflate')) {
                    htmlString = zlib.inflateSync(body).toString('utf-8');
                  } else if (contentEncoding.includes('br')) {
                    htmlString = zlib.brotliDecompressSync(body).toString('utf-8');
                  } else {
                    htmlString = body.toString('utf-8');
                  }
                } catch (error) {
                  console.error('Decompression error:', error);
                  htmlString = body.toString('utf-8');
                }

                // Inject our form monitoring script
                const injectedScript = `
                  <script>
                    (function() {
                      console.log('🔧 Form monitor injected by Vite proxy');

                      function getFieldSectionId(input) {
                        // Look for parent field section with data-role="control" and data-id attribute
                        let parent = input.parentElement;

                        while (parent && parent !== document.body) {
                          // 123FormBuilder uses data-role="control" for field sections
                          if (parent.getAttribute('data-role') === 'control' && parent.hasAttribute('data-id')) {
                            return parent.getAttribute('data-id');
                          }

                          parent = parent.parentElement;
                        }

                        // Fallback to input's own id or name
                        return input.id || input.name || 'unknown';
                      }

                      function getFieldLabel(input, fieldSectionId) {
                        // Look for the label in the parent field section
                        let parent = input.parentElement;

                        while (parent && parent !== document.body) {
                          // 123FormBuilder uses data-role="control" for field sections
                          if (parent.getAttribute('data-role') === 'control') {
                            // Look for label with data-role="label" and matching data-i18n-text
                            const expectedI18nText = 'control_label_html_' + fieldSectionId;
                            const labelEl = parent.querySelector('label[data-role="label"][data-i18n-text="' + expectedI18nText + '"]');

                            if (labelEl) {
                              return labelEl.textContent.trim();
                            }

                            // Fallback: try any label with data-role="label" if exact match not found
                            const anyLabel = parent.querySelector('label[data-role="label"]');
                            if (anyLabel) {
                              return anyLabel.textContent.trim();
                            }

                            break; // Found the field section, stop looking
                          }
                          parent = parent.parentElement;
                        }

                        // Fallback to placeholder or aria-label
                        if (input.placeholder) {
                          return input.placeholder;
                        }

                        if (input.getAttribute('aria-label')) {
                          return input.getAttribute('aria-label');
                        }

                        return '';
                      }

                      function getFieldDataType(input) {
                        // Find parent field section and get data-type attribute
                        let parent = input.parentElement;
                        while (parent && parent !== document.body) {
                          if (parent.getAttribute('data-role') === 'control') {
                            return parent.getAttribute('data-type');
                          }
                          parent = parent.parentElement;
                        }
                        return null;
                      }

                      function concatenateValues(values, dataType) {
                        // Filter out empty values
                        const nonEmpty = values.filter(function(v) { return v && v !== ''; });

                        if (nonEmpty.length === 0) return '';

                        if (dataType === 'address') {
                          // For address: join with comma and space
                          return nonEmpty.join(', ');
                        } else {
                          // For name and others: join with space
                          return nonEmpty.join(' ');
                        }
                      }

                      function sendFieldInventory() {
                        const inputs = document.querySelectorAll('input, select, textarea');
                        console.log('📊 Found ' + inputs.length + ' form fields');

                        const fieldSections = {};

                        // Group inputs by field section
                        inputs.forEach(function(input) {
                          const fieldSectionId = getFieldSectionId(input);
                          const dataType = getFieldDataType(input);

                          if (!fieldSections[fieldSectionId]) {
                            fieldSections[fieldSectionId] = {
                              id: fieldSectionId,
                              dataType: dataType,
                              label: getFieldLabel(input, fieldSectionId),
                              inputs: []
                            };
                          }

                          let value = input.value;
                          if (input.type === 'checkbox') {
                            value = input.checked;
                          } else if (input.type === 'radio') {
                            value = input.checked ? input.value : null;
                          }

                          fieldSections[fieldSectionId].inputs.push({
                            element: input,
                            type: input.type || input.tagName.toLowerCase(),
                            value: value
                          });
                        });

                        // Build fields array with concatenated values
                        const fields = [];
                        for (var sectionId in fieldSections) {
                          const section = fieldSections[sectionId];
                          const values = section.inputs.map(function(inp) { return inp.value; });
                          const concatenated = concatenateValues(values, section.dataType);

                          fields.push({
                            id: sectionId,
                            name: sectionId,
                            type: section.inputs[0].type,
                            label: section.label,
                            value: concatenated,
                            dataType: section.dataType
                          });
                        }

                        const inventoryData = {
                          type: 'formFieldInventory',
                          fields: fields,
                          timestamp: new Date().toISOString()
                        };

                        console.log('📋 Sending field inventory:', fields);
                        window.parent.postMessage(inventoryData, '*');
                      }

                      function getAllInputsForSection(fieldSectionId) {
                        const allInputs = document.querySelectorAll('input, select, textarea');
                        const sectionInputs = [];

                        allInputs.forEach(function(input) {
                          if (getFieldSectionId(input) === fieldSectionId) {
                            sectionInputs.push(input);
                          }
                        });

                        return sectionInputs;
                      }

                      function getConcatenatedValueForSection(fieldSectionId) {
                        const sectionInputs = getAllInputsForSection(fieldSectionId);
                        if (sectionInputs.length === 0) return '';

                        const dataType = getFieldDataType(sectionInputs[0]);
                        const values = sectionInputs.map(function(input) {
                          if (input.type === 'checkbox') {
                            return input.checked ? input.value : '';
                          } else if (input.type === 'radio') {
                            return input.checked ? input.value : '';
                          }
                          return input.value;
                        });

                        return concatenateValues(values, dataType);
                      }

                      function monitorForm() {
                        const inputs = document.querySelectorAll('input, select, textarea');
                        console.log('📊 Monitoring ' + inputs.length + ' form fields');

                        // Send initial inventory
                        sendFieldInventory();

                        // Monitor for clear/reset buttons - including span elements used as buttons
                        const allButtons = document.querySelectorAll('button, input[type="button"], input[type="reset"], a[role="button"], span[class*="action-bar"], span[class*="button"]');
                        console.log('🔍 Found ' + allButtons.length + ' clickable elements to monitor for clear action');

                        allButtons.forEach(function(button) {
                          button.addEventListener('click', function(e) {
                            // Get text from target or its children
                            let buttonText = (e.target.textContent || e.target.value || e.target.innerText || '').toLowerCase().trim();
                            const buttonTitle = (e.target.title || '').toLowerCase();
                            const buttonClass = (e.target.className || '').toLowerCase();

                            console.log('🖱️ Element clicked:', buttonText.substring(0, 50) || buttonTitle || buttonClass.substring(0, 50));

                            // Check if it's a clear/reset button
                            if (buttonText.includes('clear choice') || buttonText.includes('clear') || buttonText.includes('reset') ||
                                buttonTitle.includes('clear') || buttonTitle.includes('reset') ||
                                buttonClass.includes('clear') || buttonClass.includes('reset') ||
                                buttonClass.includes('choices-action-bar__button') ||
                                e.target.type === 'reset') {

                              console.log('🗑️ Clear/Reset button detected!', buttonClass);

                              setTimeout(function() {
                                console.log('🗑️ Sending formCleared event to parent');
                                window.parent.postMessage({
                                  type: 'formCleared',
                                  timestamp: new Date().toISOString()
                                }, '*');

                                // Re-send inventory after form has been cleared
                                setTimeout(function() {
                                  console.log('🔄 Re-sending inventory after clear');
                                  sendFieldInventory();
                                }, 200);
                              }, 100);
                            }
                          });
                        });

                        inputs.forEach(function(input) {
                          ['input', 'change', 'blur'].forEach(function(eventType) {
                            input.addEventListener(eventType, function(e) {
                              const fieldSectionId = getFieldSectionId(e.target);
                              const fieldType = e.target.type || e.target.tagName;
                              const label = getFieldLabel(e.target, fieldSectionId);

                              // Get concatenated value for the entire field section
                              const concatenatedValue = getConcatenatedValueForSection(fieldSectionId);

                              const data = {
                                type: 'formFieldChange',
                                fieldName: fieldSectionId,
                                fieldType: fieldType,
                                label: label,
                                value: concatenatedValue,
                                inputId: e.target.id || e.target.name,
                                timestamp: new Date().toISOString()
                              };

                              console.log('📤 Field change [' + fieldSectionId + ']:', label || fieldSectionId, '=', concatenatedValue);
                              window.parent.postMessage(data, '*');
                            });
                          });
                        });
                      }

                      if (document.readyState === 'loading') {
                        document.addEventListener('DOMContentLoaded', monitorForm);
                      } else {
                        monitorForm();
                      }

                      setTimeout(monitorForm, 2000);
                      setTimeout(monitorForm, 5000);
                    })();
                  </script>
                `;

                htmlString = htmlString.replace('</body>', injectedScript + '</body>');

                // Remove encoding-related headers and set proper headers
                const headers = { ...proxyRes.headers };
                delete headers['content-encoding'];
                delete headers['content-length'];
                delete headers['transfer-encoding'];

                res.writeHead(proxyRes.statusCode, {
                  ...headers,
                  'content-length': Buffer.byteLength(htmlString, 'utf-8')
                });
                res.end(htmlString);
              });
            } else {
              // For non-HTML responses, just pass through
              res.writeHead(proxyRes.statusCode, proxyRes.headers);
              proxyRes.pipe(res);
            }
          });
        }
      }
    }
  }
})
