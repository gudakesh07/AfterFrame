# Privacy engineering

Screenshot Studio reads dropped, pasted or selected image files using browser APIs. It validates and decodes the file locally, maintains an object URL and editor state in memory, and uses Canvas 2D to create previews and encoded exports. Downloads and clipboard writes use browser APIs. Replacing or clearing a source releases its object URL. The application stores theme preference locally.

Solid redaction replaces source pixels in the rendering pipeline and is applied as the topmost privacy effect. Blur and pixelation can retain recognizable information; use solid redaction for secrets and inspect exported images before sharing. The original image remains available in memory while editing, including undo and redo. Redaction affects rendered output and does not modify the original file.

The website requests bundled assets and framework-optimized images. Vercel Analytics is enabled on production Vercel builds; self-hosted and local builds omit its integration by default. The website also contains outbound sponsorship and social links.

Tweet Studio's local samples can be edited without retrieving real posts. Experimental live retrieval sends a validated public post identifier to FxEmbed and may fetch remote media. This is disabled by default in production and enabled in development. Enabling it can expose request metadata to external providers. Review their terms and privacy practices separately.

This page describes the application’s technical behavior. Browser extensions, operating-system clipboard handling and the user’s later sharing of exported files are outside the application’s control.
