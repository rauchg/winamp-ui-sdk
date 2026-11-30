import { createAgent, registerTools } from "@ui-sdk/web/agent"

// Imported first by main.ts: the prerendered components upgrade as soon as their
// modules load, and the bridge has to exist before then to see them created.
const allowAgentStep = (step: { confirm?: string }) =>
  step.confirm ? window.confirm(step.confirm) : true

export const agent = createAgent({ allow: allowAgentStep })
try {
  registerTools(agent, { allow: allowAgentStep })
} catch {
  // Guard against experimental browser ModelContext implementations throwing on registration
}
Object.assign(window, { winampAgent: agent })
