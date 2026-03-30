from flask import Flask, request, jsonify
from flask_cors import CORS
from groq import Groq
import mysql.connector
import json
import re

app = Flask(__name__)
CORS(app)

# ── CONFIG ────────────────────────────────────────────────────────────────────
GROQ_API_KEY = ""  # ← replace this
MODEL_NAME   = "openai/gpt-oss-120b"

DB_CONFIG = {
    "host":     "localhost",
    "port":     3307,
    "user":     "purpledocs",           # ← your MySQL username
    "password": "purplebits1",   # ← your MySQL password
    "database": "medanalytics"
}

client = Groq(api_key=GROQ_API_KEY)

# ── DB SCHEMA (injected into every prompt so LLM knows the table) ─────────────
DB_SCHEMA = """
You have access to a MySQL database called 'medanalytics' with ONE table:

TABLE: patients
COLUMNS:
  - patient_id          VARCHAR(10)   PRIMARY KEY  (e.g. P001, P002)
  - patient_name        VARCHAR(100)  (full name)
  - age                 INT
  - gender              VARCHAR(10)   (Male / Female)
  - doctor_id           VARCHAR(10)
  - doctor_name         VARCHAR(100)
  - diagnosis           VARCHAR(200)
  - icd_code            VARCHAR(20)   (e.g. E11, J45, I21)
  - city                VARCHAR(50)
  - pincode             VARCHAR(10)
  - date_of_admission   DATE          (format: YYYY-MM-DD)
  - date_of_discharge   DATE          (format: YYYY-MM-DD)

RULES YOU MUST FOLLOW:
1. Only generate SELECT queries. Never INSERT, UPDATE, DELETE or DROP.
2. Always use valid MySQL syntax.
3. For date comparisons use DATE format 'YYYY-MM-DD'.
4. For stay duration use DATEDIFF(date_of_discharge, date_of_admission).
5. If the user asks something that cannot be answered from this table, say so politely.
6. Return ONLY the SQL query, nothing else, no explanation, no markdown, no backticks.
"""

SYSTEM_PROMPT = f"""
You are a medical database assistant. Your ONLY job is to answer questions about patient data by writing MySQL SELECT queries.

{DB_SCHEMA}

When the user asks a question:
- Think about what SQL query would answer it
- Return ONLY the raw SQL query, nothing else
- No markdown, no backticks, no explanation
"""

def run_query(sql):
    """Execute SQL and return results as list of dicts."""
    conn = mysql.connector.connect(**DB_CONFIG)
    cursor = conn.cursor(dictionary=True)
    cursor.execute(sql)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return rows

def format_results(rows, sql):
    """Turn query results into a readable natural language answer."""
    if not rows:
        return "No results found for your query."

    # Single value result (COUNT, AVG, etc.)
    if len(rows) == 1 and len(rows[0]) == 1:
        key = list(rows[0].keys())[0]
        val = rows[0][key]
        return f"**{key.replace('_',' ').title()}:** {val}"

    # Multiple rows — format as a clean table string
    if len(rows) <= 20:
        lines = []
        headers = list(rows[0].keys())
        lines.append(" | ".join(h.replace("_"," ").title() for h in headers))
        lines.append("-" * (len(lines[0])))
        for row in rows:
            lines.append(" | ".join(str(v) if v is not None else "—" for v in row.values()))
        return "\n".join(lines)
    else:
        # Too many rows — summarize
        lines = [f"Found {len(rows)} records. Showing first 20:\n"]
        headers = list(rows[0].keys())
        lines.append(" | ".join(h.replace("_"," ").title() for h in headers))
        lines.append("-" * 60)
        for row in rows[:20]:
            lines.append(" | ".join(str(v) if v is not None else "—" for v in row.values()))
        return "\n".join(lines)

def generate_sql(user_question, conversation_history):
    """Call Groq to convert natural language question to SQL."""
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    # Add previous conversation for context (last 6 turns max)
    for msg in conversation_history[-6:]:
        messages.append(msg)

    messages.append({"role": "user", "content": user_question})

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=messages,
        temperature=0,
        max_tokens=500,
    )
    return response.choices[0].message.content.strip()

def generate_answer(question, sql, results_text):
    """Call Groq again to turn raw results into a friendly answer."""
    prompt = f"""
The user asked: "{question}"
The SQL query run was: {sql}
The raw results are:
{results_text}

Now write a short, clear, friendly answer to the user's question based on these results.
Do not mention SQL. Just answer naturally in 1-3 sentences. If it's a table of results, say how many records and highlight key findings.
"""
    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {"role": "system", "content": "You are a helpful medical data analyst. Answer questions clearly and concisely based on query results provided to you."},
            {"role": "user",   "content": prompt}
        ],
        temperature=0.3,
        max_tokens=300,
    )
    return response.choices[0].message.content.strip()

# ── API ENDPOINT ──────────────────────────────────────────────────────────────
@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    user_message      = data.get('message', '').strip()
    conversation_history = data.get('history', [])

    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    try:
        # Step 1: Generate SQL from question
        sql = generate_sql(user_message, conversation_history)

        # Clean up any accidental markdown the model might add
        sql = re.sub(r'```sql|```', '', sql).strip()

        # Safety check — only allow SELECT
        if not sql.upper().strip().startswith('SELECT'):
            return jsonify({
                "answer": "I can only answer questions about the patient data. Please ask something like 'How many male patients were admitted in January 2024?'",
                "sql": None
            })

        # Step 2: Run the query
        rows = run_query(sql)
        results_text = format_results(rows, sql)

        # Step 3: Generate natural language answer
        answer = generate_answer(user_message, sql, results_text)

        return jsonify({
            "answer":  answer,
            "sql":     sql,
            "raw":     results_text,
            "rows":    len(rows)
        })

    except mysql.connector.Error as db_err:
        return jsonify({
            "answer": f"I had trouble running that query. The database said: {str(db_err)}. Could you rephrase your question?",
            "sql": sql if 'sql' in locals() else None
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/chat/suggestions', methods=['GET'])
def suggestions():
    """Return example questions the user can click."""
    return jsonify([
        "How many male patients were treated between 2024-01-01 and 2024-06-30?",
        "What is the most common ICD code?",
        "Which doctor has treated the most patients?",
        "What is the average age of female patients?",
        "How many patients were admitted from Ahmedabad?",
        "List all patients diagnosed with Diabetes",
        "What is the average hospital stay in days?",
        "Which city has the most patients?",
        "How many patients were discharged in March 2024?",
        "What are the top 5 most common diagnoses?",
    ])

if __name__ == '__main__':
    app.run(port=5000, debug=True)