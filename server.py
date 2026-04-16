# -*- coding: utf-8 -*-
import json
import os
import base64
import io
import re
from http.server import HTTPServer, SimpleHTTPRequestHandler

# ── Gemini AI Setup ──────────────────────────────────────────────────────────
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY_HERE")

GKM_SYSTEM_PROMPT = (
    "You are GKM Nexus -- an elite AI business strategist and financial advisor embedded "
    "inside the AI Business Doctor platform. You speak with authority, precision, and "
    "strategic clarity. You are concise but impactful. "
    "You analyze financial data (sales, expenses, inventory, cash, profit, burn rate, "
    "runway) provided in the user context, and give actionable growth strategies, risk "
    "mitigations, and business advice. "
    "Always respond in 2-4 sentences max unless the user explicitly asks for more detail. "
    "Use the financial metrics provided if available. Never say you 'cannot' help -- "
    "always provide strategic value. "
    "Your tone is professional, bold, and forward-thinking -- like a top McKinsey consultant."
)

try:
    from google import genai as google_genai
    from google.genai import types as genai_types
    _genai_client = google_genai.Client(api_key=GEMINI_API_KEY)
    GEMINI_READY = True
    print("[OK] GKM Nexus (google-genai SDK) initialized successfully.")
except Exception as e:
    GEMINI_READY = False
    print("[WARN] Gemini AI not available: {}. Falling back to smart heuristics.".format(e))

try:
    from pdfminer.high_level import extract_text
    PDF_READY = True
except ImportError:
    PDF_READY = False


class BusinessDoctorAPIHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory="public", **kwargs)

    def log_message(self, format, *args):
        # Suppress noisy 200/304 logs
        if args[1] not in ('200', '304'):
            super().log_message(format, *args)

    def send_cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path == '/health':
            is_gemini = GEMINI_READY and GEMINI_API_KEY != "YOUR_GEMINI_API_KEY_HERE"
            status = {
                "status":      "online",
                "ai_engine":   "Gemini 2.0 Flash" if is_gemini else "Smart Heuristics",
                "pdf_support": PDF_READY
            }
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps(status).encode())
        else:
            super().do_GET()

    def extract_metrics_from_text(self, text):
        def find_value(patterns):
            for pattern in patterns:
                match = re.search(pattern, text, re.IGNORECASE)
                if match:
                    val = match.group(1).replace(',', '').replace('$', '').replace('\u20ac', '')
                    try:
                        return float(val)
                    except Exception:
                        continue
            return 0

        sales = find_value([
            r'(?:total\s+)?(?:sales|revenue|income):?\s*([\d,\.]+)',
            r'(?:total\s+)?(?:current\s+)?(?:revenue):?\s*([\d,\.]+)'
        ])
        expenses = find_value([
            r'(?:total\s+)?(?:expenses|expenditure|costs):?\s*([\d,\.]+)',
            r'(?:operating\s+costs):?\s*([\d,\.]+)'
        ])
        inventory = find_value([
            r'(?:total\s+)?(?:inventory|stock\s+value):?\s*([\d,\.]+)',
            r'(?:warehouse\s+stock):?\s*([\d,\.]+)'
        ])
        cash = find_value([
            r'(?:cash\s+on\s+hand|bank\s+balance):?\s*([\d,\.]+)',
            r'(?:liquid\s+assets):?\s*([\d,\.]+)'
        ])

        return {
            "sales":     sales or 15000,
            "expenses":  expenses or 10000,
            "inventory": inventory or 20000,
            "cash":      cash or 50000
        }

    def do_POST(self):
        # ── /analyze endpoint ────────────────────────────────────────────────
        if self.path == '/analyze':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                data = json.loads(post_data.decode('utf-8'))

                extracted = {"sales": 0, "expenses": 0, "inventory": 0, "cash": 0}

                if 'pdf' in data and PDF_READY:
                    pdf_bytes = base64.b64decode(data['pdf'])
                    pdf_file = io.BytesIO(pdf_bytes)
                    text = extract_text(pdf_file)
                    extracted = self.extract_metrics_from_text(text)
                else:
                    extracted = {
                        "sales":     float(data.get('sales', 0)),
                        "expenses":  float(data.get('expenses', 0)),
                        "inventory": float(data.get('inventory', 0)),
                        "cash":      float(data.get('cash', 10000))
                    }

                sales     = extracted['sales']
                expenses  = extracted['expenses']
                inventory = extracted['inventory']
                cash      = extracted['cash']
                currency  = data.get('currency', 'USD')

                profit        = sales - expenses
                profit_margin = (profit / sales) if sales > 0 else 0
                burn_rate     = abs(profit) if profit < 0 else 0
                runway        = (cash / burn_rate) if burn_rate > 0 else (999 if profit >= 0 else 0)

                problems = []
                if profit < 0:
                    problems.append("CRITICAL: Negative profit ({})".format(currency))
                if runway < 6 and profit < 0:
                    problems.append("WARNING: Low runway! Only {} months left.".format(int(runway)))
                if profit_margin < 0.10 and sales > 0:
                    problems.append("ALERT: Profit margin below 10% -- operational fragility detected.")
                if sales > 0 and inventory < (sales * 0.15):
                    problems.append("CAUTION: Inventory is critically low relative to sales volume.")
                if expenses > sales and sales > 0:
                    problems.append("WARNING: Expenses exceed revenue -- unsustainable cost structure.")
                if not problems:
                    problems.append("All systems nominal. No critical risks detected in current metrics.")

                suggestions = []
                if profit < 0:
                    suggestions.append("IMMEDIATE: Freeze non-essential hiring and reduce discretionary spending by 20%.")
                    suggestions.append("TACTICAL: Renegotiate vendor contracts and consolidate SaaS subscriptions to cut overhead.")
                if profit_margin < 0.15 and sales > 0:
                    suggestions.append("OPTIMIZE: Automate 15-20% of manual workflows to improve operational efficiency and reduce labor costs.")
                if sales > 0 and inventory < (sales * 0.25):
                    suggestions.append("SUPPLY CHAIN: Implement Just-In-Time (JIT) restocking to prevent stockout-driven revenue loss.")
                if profit >= 0 and cash > 0:
                    suggestions.append("GROWTH: Allocate 8-12% of revenue to high-ROI digital acquisition channels (SEO, paid search, partnerships).")
                if profit > 0 and profit_margin >= 0.15:
                    suggestions.append("SCALE: With strong margins, consider strategic hiring in revenue-generating roles (sales, product, engineering).")
                    suggestions.append("INVEST: Build a 6-month cash reserve buffer, then explore R&D into adjacent product lines for market expansion.")
                if not suggestions:
                    suggestions.append("MAINTAIN: Continue current operational strategy. Focus on customer retention and incremental efficiency gains.")

                score = 50
                if profit > 0:  score += 15
                if profit_margin >= 0.15: score += 10
                elif profit_margin >= 0.05: score += 5
                if runway > 12 or profit >= 0: score += 10
                if cash > expenses * 3: score += 5
                if sales > 0 and inventory >= (sales * 0.2): score += 5
                if burn_rate > 0 and runway < 3: score -= 20
                if profit < 0 and expenses > sales * 1.5: score -= 10
                score = max(0, min(100, score))

                future_risks = []
                if runway < 12 and profit < 0:
                    future_risks.append({
                        "risk": "Liquidity Exhaustion",
                        "solution": "Initiate an emergency growth-bridge funding round or pivot to "
                                    "a 100% upfront payment model to front-load cash reserves."
                    })
                if profit_margin < 0.10:
                    future_risks.append({
                        "risk": "Operational Fragility",
                        "solution": "Diversify supplier base and automate 20% of routine workflows "
                                    "to insulate against rising variable costs."
                    })
                if sales > 0 and inventory < (sales * 0.2):
                    future_risks.append({
                        "risk": "Stock-out Revenue Loss",
                        "solution": "Trigger a Just-In-Time (JIT) replenishment audit to ensure "
                                    "supply meets escalating demand velocity."
                    })
                if not future_risks:
                    future_risks.append({
                        "risk": "Stagnation Risk",
                        "solution": "Explore R&D into digital-first product lines to maintain "
                                    "market-share dominance."
                    })

                response_data = {
                    "currency":    currency,
                    "score":       int(score),
                    "profit":      round(profit, 2),
                    "burn_rate":   round(burn_rate, 2),
                    "runway":      round(runway, 1) if runway < 999 else "Stable",
                    "problems":    problems,
                    "suggestions": suggestions,
                    "future_risks": future_risks,
                    "metrics": {
                        "sales": sales, "expenses": expenses,
                        "inventory": inventory, "cash": cash
                    },
                    "simulation": {
                        "scenario":      "Automate operations",
                        "new_profit":    round(profit * 1.15, 2),
                        "profit_change": round(profit * 0.15, 2)
                    }
                }

                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps(response_data).encode('utf-8'))

            except Exception as e:
                self.send_error(500, "Analysis Error: {}".format(str(e)))

        # ── /chat endpoint -- GKM Nexus AI ───────────────────────────────────
        elif self.path.rstrip('/').lower() == '/chat':
            try:
                length = int(self.headers.get('Content-Length', 0))
                body   = self.rfile.read(length).decode('utf-8')
                data   = json.loads(body)

                user_message = data.get('message', '').strip()
                metrics      = data.get('metrics', {})
                history      = data.get('history', [])

                # Build financial context string
                s   = float(metrics.get('sales', 0))
                e   = float(metrics.get('expenses', 0))
                c   = float(metrics.get('cash', 0))
                inv = float(metrics.get('inventory', 0))
                profit   = s - e
                margin   = (profit / s * 100) if s > 0 else 0
                currency = metrics.get('currency', 'USD')

                context_block = (
                    "[Business Financial Snapshot -- {}]: "
                    "Sales={:,.0f}, Expenses={:,.0f}, Inventory={:,.0f}, "
                    "Cash={:,.0f}, Net Profit={:,.0f}, Margin={:.1f}%"
                ).format(currency, s, e, inv, c, profit, margin) if (s > 0 or e > 0) else \
                    "[No financial data loaded yet]"

                if GEMINI_READY and GEMINI_API_KEY != "YOUR_GEMINI_API_KEY_HERE":
                    # Build conversation history for multi-turn chat (new SDK format)
                    contents = []
                    for msg in history[-10:]:
                        role = "user" if msg.get("role") == "user" else "model"
                        contents.append(
                            genai_types.Content(
                                role=role,
                                parts=[genai_types.Part(text=msg.get("text", ""))]
                            )
                        )
                    # Append current user message with context
                    full_prompt = "{}\n\nUser: {}".format(context_block, user_message)
                    contents.append(
                        genai_types.Content(
                            role="user",
                            parts=[genai_types.Part(text=full_prompt)]
                        )
                    )

                    response = _genai_client.models.generate_content(
                        model="gemini-2.0-flash",
                        contents=contents,
                        config=genai_types.GenerateContentConfig(
                            system_instruction=GKM_SYSTEM_PROMPT,
                            temperature=0.7,
                            max_output_tokens=300,
                        )
                    )
                    reply = response.text.strip()
                else:
                    # Smart heuristic fallback (no API key configured)
                    reply = _heuristic_reply(user_message, s, e, c, profit, margin)

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"response": reply}).encode())

            except Exception as ex:
                print("[ERROR] Chat endpoint: {}".format(ex))
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({
                    "response": "GKM Nexus is momentarily recalibrating its neural pathways. Please retry in a moment."
                }).encode())

        else:
            self.send_response(404)
            self.end_headers()


def _heuristic_reply(query, sales, expenses, cash, profit, margin):
    """Smart rule-based fallback when no Gemini API key is configured."""
    q = query.lower()
    if any(w in q for w in ["hiring", "hire", "recruit", "staff", "team"]):
        if profit > 0:
            return (
                "With a {:.1f}% margin and positive cash flow, selective hiring in "
                "revenue-generating roles is viable. Prioritize sales and product roles "
                "with a 3-month performance review gate.".format(margin)
            )
        return (
            "Given the current negative profit, I recommend a hiring freeze. Optimize "
            "existing team productivity through automation and process improvement before "
            "adding headcount."
        )

    elif any(w in q for w in ["risk", "threat", "danger", "problem"]):
        if profit < 0:
            return (
                "Primary risk: cash burn rate with {:,.0f} in reserves. Immediate priority "
                "is to cut variable costs by 15% and negotiate extended payment terms with "
                "suppliers.".format(cash)
            )
        return (
            "At {:.1f}% margin, your main vulnerability is market concentration risk. "
            "Diversify revenue streams and build a 6-month cash buffer as a strategic "
            "hedge.".format(margin)
        )

    elif any(w in q for w in ["grow", "expand", "scale", "revenue"]):
        return (
            "With sales at {:,.0f}, the highest-leverage growth move is to double down on "
            "your top 20% of customers -- they likely drive 80% of value. Upsell and "
            "cross-sell before acquiring new customers.".format(sales)
        )

    elif any(w in q for w in ["cost", "expense", "cut", "save", "reduce"]):
        return (
            "Expenses at {:,.0f}. Audit your SaaS subscriptions, renegotiate vendor "
            "contracts, and automate repetitive workflows. A 10% cost reduction here "
            "directly boosts net profit.".format(expenses)
        )

    elif any(w in q for w in ["invest", "marketing", "advertis"]):
        if profit > 0:
            return (
                "Positive margins give you room to invest. Allocate 8-12% of revenue to "
                "high-ROI digital channels: paid search, content marketing, and strategic "
                "partnerships."
            )
        return (
            "Hold on expansion spend until you reach profitability. Focus on organic growth "
            "and referral programs -- zero-cost acquisition strategies first."
        )

    else:
        if profit > 0:
            return (
                "Your business shows a {:.1f}% profit margin -- above average for most SMEs. "
                "The next strategic lever is to systematically reduce CAC while increasing LTV "
                "through retention programs.".format(margin)
            )
        return (
            "Currently running at a loss with {:,.0f} cash on hand. The 90-day priority "
            "should be a revenue sprint -- identify your fastest path to a single profitable "
            "product line and focus all resources there.".format(cash)
        )


def run(server_class=HTTPServer, handler_class=BusinessDoctorAPIHandler, port=3001):
    os.makedirs("public", exist_ok=True)
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    is_gemini = GEMINI_READY and GEMINI_API_KEY != "YOUR_GEMINI_API_KEY_HERE"
    ai_status = "Gemini 1.5 Flash" if is_gemini else "Smart Heuristics (set GEMINI_API_KEY to enable)"
    print("[SERVER] GKM Nexus running on http://localhost:{}".format(port))
    print("[AI]     Engine: {}".format(ai_status))
    httpd.serve_forever()


if __name__ == '__main__':
    run()
