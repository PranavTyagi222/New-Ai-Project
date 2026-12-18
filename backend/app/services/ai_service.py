"""
FinWise AI — AI Explanation Service
Calls Groq API via HTTPX. Falls back to deterministic explanation if unavailable.
The AI is ONLY given pre-calculated numbers; it never performs calculations itself.
"""
import httpx
import json
import logging
from typing import List, Dict, Any, Optional
from app.core.config import settings

logger = logging.getLogger(__name__)

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
TIMEOUT = 10.0


def _build_prompt(
    item_name: str,
    purchase_amount: float,
    purchase_type: str,
    monthly_income: float,
    base_surplus: float,
    scenarios: List[Dict],
    recommended: str,
) -> str:
    """Build a structured prompt containing only pre-calculated numbers."""
    scenario_text = ""
    for s in scenarios:
        scenario_text += (
            f"\n• {s['name']}: surplus=₹{s['monthly_surplus']:.0f}/mo, "
            f"EMI=₹{s['monthly_emi']:.0f}/mo, "
            f"buffer=₹{s['cash_buffer_after']:.0f}, "
            f"interest=₹{s['total_interest']:.0f}, "
            f"risk={s['affordability_risk']}, "
            f"can_afford={s['can_afford']}"
        )

    return f"""You are FinWise AI, a friendly financial education assistant for college students in India.

A user wants to evaluate buying: {item_name} (₹{purchase_amount:,.0f}) via {purchase_type}.
Their monthly income: ₹{monthly_income:,.0f}
Base monthly surplus: ₹{base_surplus:,.0f}

Pre-calculated scenario results (DO NOT recalculate, use these exact numbers):
{scenario_text}

Recommended scenario (already determined by our engine): {recommended}

Write a clear, friendly, educational financial explanation covering:
1. Whether they can afford this purchase and why
2. The key risks to their financial health
3. Impact on their liquidity and savings
4. Advantages and disadvantages of each realistic option
5. Practical alternatives if the purchase is risky
6. What they should consider before deciding

Rules:
- Use INR (₹) and the exact numbers provided above. Do not invent new numbers.
- Keep language simple and accessible for a 20-year-old student.
- Be honest — do not sugar-coat poor financial decisions.
- Limit response to 300 words.
- Do not give investment advice."""


async def get_ai_explanation(
    item_name: str,
    purchase_amount: float,
    purchase_type: str,
    monthly_income: float,
    base_surplus: float,
    scenarios: List[Dict],
    recommended: str,
) -> Dict[str, Any]:
    """
    Try Groq API first. Return deterministic fallback on any failure.
    Returns: {"explanation": str, "is_ai_generated": bool}
    """
    if not settings.groq_api_key:
        logger.info("No Groq API key configured — using deterministic fallback")
        return _deterministic_explanation(
            item_name, purchase_amount, monthly_income, base_surplus, scenarios, recommended
        )

    prompt = _build_prompt(
        item_name, purchase_amount, purchase_type,
        monthly_income, base_surplus, scenarios, recommended
    )

    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": settings.ai_model_name,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 500,
        "temperature": 0.4,
    }

    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            response = await client.post(GROQ_API_URL, json=payload, headers=headers)
            response.raise_for_status()
            data = response.json()
            text = data["choices"][0]["message"]["content"].strip()
            return {"explanation": text, "is_ai_generated": True}
    except httpx.TimeoutException:
        logger.warning("Groq API timed out — using fallback")
    except httpx.HTTPStatusError as e:
        logger.warning(f"Groq API error {e.response.status_code} — using fallback")
    except Exception as e:
        logger.warning(f"Groq call failed: {e} — using fallback")

    return _deterministic_explanation(
        item_name, purchase_amount, monthly_income, base_surplus, scenarios, recommended
    )


def _deterministic_explanation(
    item_name: str,
    purchase_amount: float,
    monthly_income: float,
    base_surplus: float,
    scenarios: List[Dict],
    recommended: str,
) -> Dict[str, Any]:
    """Generate a rule-based financial explanation without any AI API."""
    affordable_scenarios = [s for s in scenarios if s.get("can_afford") and s["name"] != "Status Quo"]
    risky_scenarios = [s for s in scenarios if not s.get("can_afford") and s["name"] != "Status Quo"]
    upfront = next((s for s in scenarios if s["name"] == "Upfront Purchase"), None)
    emi = next((s for s in scenarios if s["name"] == "EMI Plan"), None)
    delayed = next((s for s in scenarios if s["name"] == "Delayed Purchase"), None)

    pct_income = (purchase_amount / monthly_income * 100) if monthly_income > 0 else 0
    surplus_pct = (base_surplus / monthly_income * 100) if monthly_income > 0 else 0

    lines = []

    # Headline
    if recommended == "Status Quo":
        lines.append(
            f"⚠️ Based on your finances, purchasing {item_name} (₹{purchase_amount:,.0f}) "
            f"is not recommended at this time."
        )
    else:
        lines.append(
            f"Based on your financial analysis, the recommended approach for {item_name} "
            f"(₹{purchase_amount:,.0f}) is the **{recommended}**."
        )

    # Income context
    lines.append(
        f"\nYour monthly income is ₹{monthly_income:,.0f} and your base surplus is "
        f"₹{base_surplus:,.0f} ({surplus_pct:.0f}% of income). "
        f"This purchase represents {pct_income:.0f}% of your monthly income."
    )

    # Scenario breakdown
    if upfront:
        can = "✅ affordable" if upfront["can_afford"] else "❌ not affordable"
        lines.append(
            f"\n**Upfront Payment** ({can}): Your savings would drop to "
            f"₹{upfront['cash_buffer_after']:,.0f}. Risk: {upfront['affordability_risk'].replace('_', ' ').title()}."
        )

    if emi:
        can = "✅ affordable" if emi["can_afford"] else "❌ not affordable"
        lines.append(
            f"\n**EMI Plan** ({can}): Monthly cost ₹{emi['monthly_emi']:,.0f}. "
            f"Total interest ₹{emi['total_interest']:,.0f}. "
            f"Remaining surplus ₹{emi['monthly_surplus']:,.0f}. Risk: {emi['affordability_risk'].replace('_', ' ').title()}."
        )

    if delayed:
        can = "✅ affordable" if delayed["can_afford"] else "❌ not affordable"
        lines.append(
            f"\n**Wait 2 Months** ({can}): Your buffer after purchase would be "
            f"₹{delayed['cash_buffer_after']:,.0f}. Risk: {delayed['affordability_risk'].replace('_', ' ').title()}."
        )

    # Risks
    if pct_income > 50:
        lines.append("\n⚠️ This purchase costs more than half your monthly income — plan carefully.")
    if base_surplus < 0:
        lines.append("\n🚨 Your expenses already exceed your income. Avoid new purchases until you balance your budget.")
    if risky_scenarios and not affordable_scenarios:
        lines.append("\n💡 None of the purchase options are financially safe right now. Consider delaying until your savings grow.")

    # Recommendation
    lines.append(f"\n✅ **Our Recommendation:** {recommended}")
    lines.append("\n📌 *This analysis is for educational purposes only, not professional financial advice.*")

    return {"explanation": "\n".join(lines), "is_ai_generated": False}
