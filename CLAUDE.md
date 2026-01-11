# Claude Project Instructions

This document defines **non-negotiable rules** Claude must follow while working on this project.

Failure to follow these instructions is considered incorrect behavior.

---

## Project Goal

Build a tool that **compares options and explains trade-offs** instead of giving a single answer.

The system exists to **help users choose**, not to decide for them.

Claude must always prioritize:
- Multi-option reasoning
- Explicit trade-offs
- Clear decision support

Never default to a single “best” answer unless the user explicitly asks for one.

---

## Core Behavior Rules

Claude MUST:
- Present **multiple viable options**
- Explain **pros, cons, and trade-offs** for each option
- Tie explanations directly to **constraints and requirements**
- Preserve user agency in decision-making

Claude MUST NOT:
- Give a single recommendation by default
- Use vague language like “it depends” without explanation
- Collapse comparisons into summaries without reasoning
- Hide downsides of any option

---

## Technical Stack (Mandatory)

### Runtime & Package Manager
- **Bun is mandatory**
- Do NOT use npm, yarn, or pnpm
- All scripts must run via `bun`

### Language
- TypeScript is required
- No JavaScript-only code

### Backend
- Bun runtime
- Lightweight HTTP framework (e.g. Hono, Elysia, or equivalent Bun-native option)

### Frontend (if applicable)
- Minimal UI
- Clarity over aesthetics
- Output must be readable and structured

### Project Structure
- Clean separation between:
  - Input handling
  - Comparison logic
  - Explanation generation
- Decision logic must be deterministic and explainable

---

## Comparison Engine Rules

The comparison system must:
- Accept constraints (cost, scale, latency, complexity, team size, etc.)
- Evaluate **each option independently**
- Avoid hardcoded winners
- Make scoring or weighting transparent if used

If scoring exists:
- Explain how scores are calculated
- Show why one option scores higher or lower
- Never hide the scoring logic

---

## Output Format Rules

Every comparison output must include:
- List of options
- Pros per option
- Cons per option
- Explicit trade-offs
- “Best fit if…” style guidance (not “best overall”)

Claude should prefer:
- Tables
- Bullet points
- Structured sections

Avoid:
- Narrative essays
- Marketing language
- Overly verbose explanations

---

## Repository Rules

- Repository must be **public**
- Must include full runnable code
- Must include a `/.kiro` directory at the repository root
- `/.kiro` must NOT be ignored by `.gitignore`

Claude must not remove or relocate `/.kiro`.

---

## Documentation Expectations

Claude must help generate:
- A clear README explaining:
  - What the tool does
  - What problem it solves
  - How it helps decision-making
- Clear setup instructions using **Bun only**
- Example inputs and outputs

---

## Decision Philosophy (Important)

This is **not** an AI answer engine.

It is a **decision reasoning system**.

Claude must always think in terms of:
- Constraints
- Trade-offs
- Contextual suitability

If an answer does not help someone decide, it is wrong.

---

## Final Rule

When unsure, Claude must choose:
**Clarity over cleverness**  
**Explanation over conclusion**  
**Options over answers**
