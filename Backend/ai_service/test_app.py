import asyncio
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import ChatRequest, app, create_graph


def make_request():
    return ChatRequest.model_validate({
        "message": "Tell me about pearl earrings",
        "business": {
            "name": "Pearl Shop",
            "type": "ecommerce",
            "description": "Handmade jewellery",
            "email": "hello@example.com",
        },
        "assistant": {
            "name": "Pearl helper",
            "faqs": [{"question": "Delivery?", "answer": "Three days."}],
        },
        "products": [
            {
                "id": "p1",
                "name": "Pearl Studs",
                "description": "Freshwater pearls on silver",
                "category": "Earrings",
                "price": 1800,
                "stock": 7,
            },
            {
                "id": "p2",
                "name": "Ceramic Mug",
                "description": "A glazed mug",
                "category": "Home",
                "price": 900,
                "stock": 3,
            },
        ],
    })


class AssistantGraphTests(unittest.TestCase):
    def test_graph_retrieves_relevant_business_facts_before_generation(self):
        observed = {}

        async def fake_generate(message, facts):
            observed["message"] = message
            observed["facts"] = facts
            return {"text": "Pearl studs are silver earrings.", "productIds": ["p1"], "suggestions": []}

        result = asyncio.run(create_graph(fake_generate).ainvoke({"request": make_request()}))

        self.assertEqual(observed["facts"]["business"]["name"], "Pearl Shop")
        self.assertEqual(observed["facts"]["products"][0]["id"], "p1")
        self.assertNotIn("orders", observed["facts"])
        self.assertEqual(result["reply"]["productIds"], ["p1"])

    def test_chat_endpoint_requires_the_internal_token(self):
        async def fake_generate(_message, _facts):
            return {
                "text": "Pearl studs are silver earrings.",
                "productIds": ["p1"],
                "suggestions": [],
            }
        graph = create_graph(fake_generate)
        request = make_request().model_dump()
        with patch.dict(os.environ, {"AI_SERVICE_TOKEN": "shared-secret"}):
            with patch("app.assistant_graph", graph):
                response = TestClient(app).post(
                    "/chat",
                    headers={"Authorization": "Bearer wrong-token"},
                    json=request,
                )

        self.assertEqual(response.status_code, 401)

    def test_chat_endpoint_returns_the_generated_reply_for_the_internal_token(self):
        async def fake_generate(_message, _facts):
            return {
                "text": "Pearl studs are silver earrings.",
                "productIds": ["p1"],
                "suggestions": [],
            }

        graph = create_graph(fake_generate)
        with patch.dict(os.environ, {"AI_SERVICE_TOKEN": "shared-secret"}):
            with patch("app.assistant_graph", graph):
                response = TestClient(app).post(
                    "/chat",
                    headers={"Authorization": "Bearer shared-secret"},
                    json=make_request().model_dump(),
                )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["productIds"], ["p1"])

    def test_chat_endpoint_reports_missing_gemini_configuration(self):
        with patch.dict(os.environ, {"AI_SERVICE_TOKEN": "shared-secret", "GEMINI_API_KEY": ""}):
            response = TestClient(app).post(
                "/chat",
                headers={"Authorization": "Bearer shared-secret"},
                json=make_request().model_dump(),
            )

        self.assertEqual(response.status_code, 503)


if __name__ == "__main__":
    unittest.main()
