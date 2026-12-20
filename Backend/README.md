# Backend

The public storefront assistant is available at `POST /api/public/businesses/:id/chat`.
The Express backend keeps exact catalog, price, stock, and FAQ matches on its existing
deterministic path. Questions it cannot confidently answer are forwarded to a private
Python FastAPI service that uses LangGraph and Gemini.

## Run the AI service

Use `.env.example` as a reference for the required variables. Put real local values in
`Backend/.env`; that file is ignored by Git.

Install Python dependencies from this directory:

```powershell
python -m pip install -r ai_service\requirements.txt
```

Set `GEMINI_API_KEY` and `AI_SERVICE_TOKEN` in the Python service environment. The Node
backend must use the same `AI_SERVICE_TOKEN` and set `AI_SERVICE_URL` to the service URL.
For local development, run the AI service from this directory:

```powershell
uvicorn app:app --app-dir ai_service --host 127.0.0.1 --port 8000
```

Set `AI_SERVICE_URL=http://127.0.0.1:8000` for the backend. `GEMINI_MODEL` is optional and
defaults to `gemini-3.5-flash-lite`. Never put the Gemini key or service token in frontend code.
Without AI service configuration, deterministic replies continue to work and AI-only questions
return an explicit `503 AI_UNAVAILABLE` response.

The AI service receives only the selected business's public profile, owner-written FAQs, and
active catalog data. It has no database credentials and does not receive raw orders or customer
details. The assistant cannot execute SQL or submit orders; customers complete checkout through
the existing storefront flow.

## Run and test

From `Backend`, install Node dependencies with `npm install`, start with `npm run dev`, and run
Node tests with `npm test`. Run Python service tests with
`python -m unittest discover -s ai_service -p "test_*.py"`.
