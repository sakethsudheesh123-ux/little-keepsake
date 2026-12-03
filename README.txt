LITTLE KEEPSAKE V3 — AI CONNECTED BUILD

WHAT'S NEW
- AI photo analysis using Gemini 3.8 Flash through Vercel AI Gateway.
- AI returns eight distinct scrapbook art directions based on the uploaded images.
- Plans include palette, layout family, headline, captions, paper layers, decorations and tape.
- AI edit prompt lets you ask for changes in natural language.
- Upload limit remains 20 photos.
- Photos are resized in the browser before being sent for analysis.
- API key is used only by a Netlify Function; it is not included in browser code.

IMPORTANT
This is an AI art-direction integration: the model analyses photos and plans the composition. The browser renderer assembles the actual page from original photos and built-in decorative elements. It does not yet generate new illustrated sticker artwork or perform AI background removal/cutouts. Original uploaded people/photos are not regenerated.

REQUIRED SETUP
1. Create a Vercel AI Gateway API key at https://vercel.com/ai-gateway
2. In Netlify, open Site configuration / Project configuration > Environment variables.
3. Add:
   Key: AI_GATEWAY_API_KEY
   Value: your Vercel AI Gateway key
4. Redeploy the site with the Netlify Function included.

MODEL
Default: google/gemini-3.8-flash
You can override it by setting the Netlify environment variable AI_MODEL.
Vercel currently lists Gemini 3.8 Flash as supporting image input. Its published AI Gateway starting rates are $0.75 / 1M input tokens and $3.75 / 1M output tokens during the listed promotion. Actual cost depends on photo sizes, number of photos and response length. Check current pricing before regular use.

DEPLOYMENT NOTE
This is no longer a static-only site. Netlify Drop's simple folder upload may not package serverless functions reliably. Deploy using Netlify CLI or connect the project to a Git provider so Netlify can build and deploy the function. Do not put the API key in app.js or index.html.
