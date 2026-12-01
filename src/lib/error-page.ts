export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Hospital Results</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 48rem; width: 100%; text-align: left; padding: 2rem; background: white; border-radius: 0.5rem; border: 1px solid #e5e7eb; }
      h1 { font-size: 1.5rem; font-weight: 600; margin: 0 0 1.5rem; }
      .empty-state { padding: 1rem; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0.375rem; }
      .empty-state p { margin: 0 0 0.5rem; color: #374151; }
      .empty-state p.title { font-weight: 500; font-size: 1rem; color: #111; }
      .empty-state p:last-child { margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Hospital Results</h1>
      <div class="empty-state">
        <p class="title">Nearby Hospitals Found</p>
        <p style="font-size: 2rem; font-weight: bold; margin: 1rem 0;">0</p>
        <p>No hospitals found for the selected condition and location.</p>
        <div style="margin-top: 1rem;">
          <p>Try changing:</p>
          <ul style="margin-top: 0.5rem; padding-left: 1.5rem;">
            <li>City</li>
            <li>Disease</li>
            <li>Symptoms</li>
            <li>Body Part</li>
          </ul>
        </div>
      </div>
    </div>
  </body>
</html>`;
}
