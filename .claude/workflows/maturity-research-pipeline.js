export const meta = {
  name: 'maturity-research-pipeline',
  description: 'Adversarial multi-agent research pipeline that proposes new, cited, facilitation-tested criteria for one dimension of the Maturity Matrix',
  phases: [
    { title: 'Scope' },
    { title: 'Research' },
    { title: 'Verify' },
    { title: 'Distill' },
    { title: 'Facilitation gate' },
    { title: 'Integrate' },
  ],
}

const MODALITIES = [
  'industry benchmark reports (DORA/Accelerate-style research)',
  'academic/preprint research (e.g. METR-style empirical studies)',
  'vendor and practitioner engineering blogs',
  'OSS tooling changelogs and real-world case studies',
  'security/OWASP angle',
]

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    weakSpots: { type: 'array', items: { type: 'string' } },
    staleCitations: { type: 'array', items: { type: 'string' } },
    searchAngles: { type: 'array', items: { type: 'string' } },
  },
  required: ['weakSpots', 'searchAngles'],
}

const CLAIMS_SCHEMA = {
  type: 'object',
  properties: {
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          quote: { type: 'string' },
          url: { type: 'string' },
          date: { type: 'string' },
          sourceType: { type: 'string' },
          bridge: { type: 'string' },
        },
        required: ['claim', 'quote', 'url', 'sourceType'],
      },
    },
  },
  required: ['claims'],
}

const DEBATE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['sound', 'fixable', 'unsupported'] },
    issue: { type: 'string' },
    correction: { type: 'string' },
  },
  required: ['verdict'],
}

const STRENGTHEN_SCHEMA = {
  type: 'object',
  properties: {
    claim: { type: 'string' },
    quote: { type: 'string' },
    url: { type: 'string' },
    sourceType: { type: 'string' },
    corroborated: { type: 'boolean' },
    caveats: { type: 'string' },
  },
  required: ['claim', 'quote', 'url', 'sourceType'],
}

const CITECHECK_SCHEMA = {
  type: 'object',
  properties: { verified: { type: 'boolean' }, issue: { type: 'string' } },
  required: ['verified'],
}

const CANDIDATES_SCHEMA = {
  type: 'object',
  properties: {
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          level: { type: 'number' },
          draftTitle: { type: 'string' },
          rationale: { type: 'string' },
          citationKeys: { type: 'array', items: { type: 'string' } },
        },
        required: ['level', 'draftTitle'],
      },
    },
  },
  required: ['candidates'],
}

const FINAL_CRITERION_SCHEMA = {
  type: 'object',
  properties: {
    level: { type: 'number' },
    title: { type: 'string' },
    action: { type: 'string' },
    citationKeys: { type: 'array', items: { type: 'string' } },
    newCitations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          source: { type: 'string' },
          href: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['key', 'source', 'href'],
      },
    },
    rejected: { type: 'boolean' },
    reason: { type: 'string' },
  },
  required: ['level', 'title', 'action'],
}

const FACILITATION_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    clarityScore: { type: 'number' },
    timingMinutes: { type: 'number' },
    objections: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass', 'objections'],
}

const INTEGRATE_SCHEMA = {
  type: 'object',
  properties: {
    draftPath: { type: 'string' },
    changelog: { type: 'string' },
    typecheckPassed: { type: 'boolean' },
  },
  required: ['draftPath', 'changelog', 'typecheckPassed'],
}

function dedupeClaims(claims) {
  const seen = new Set()
  const out = []
  for (const c of claims) {
    const key = (c.claim || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(c)
  }
  return out
}

const parsedArgs = typeof args === 'string' ? JSON.parse(args) : args
const dimensionId = parsedArgs && parsedArgs.dimensionId
if (!dimensionId) throw new Error('maturity-research-pipeline requires args.dimensionId (got: ' + JSON.stringify(args) + ')')

phase('Scope')
const brief = await agent(
  `Read src/data/dimensions.yaml and src/data/citations.yaml. Scope a research run for the "${dimensionId}" dimension: ` +
  `identify weak spots (vague titles, single-citation claims, thin coverage of a level), stale citations for fast-moving ` +
  `agentic-development topics, and concrete search angles for research scouts to chase.`,
  { agentType: 'synthesizer', schema: BRIEF_SCHEMA }
)
log(`Scope: ${brief.searchAngles.length} search angle(s), ${brief.staleCitations.length} stale citation(s) flagged`)

phase('Research')
async function researchRound(extraContext) {
  const results = await parallel(MODALITIES.map((modality) => () =>
    agent(
      `Research brief for dimension "${dimensionId}": weak spots: ${brief.weakSpots.join('; ')}. ` +
      `Search angles: ${brief.searchAngles.join('; ')}. ${extraContext || ''} ` +
      `Your assigned source modality is: ${modality}. Stay inside it.`,
      { agentType: 'research-scout', phase: 'Research', schema: CLAIMS_SCHEMA }
    )
  ))
  return results.filter(Boolean).flatMap((r) => r.claims)
}

let claims = dedupeClaims(await researchRound())
if (claims.length < MODALITIES.length * 2) {
  log(`Research: only ${claims.length} claim(s) after first sweep — running one more round for gaps`)
  const more = await researchRound('A first sweep came back thin — dig for material this brief hasn\'t surfaced yet.')
  claims = dedupeClaims([...claims, ...more])
}
log(`Research: ${claims.length} deduped claim(s) entering verification`)

phase('Verify')
const MAX_DEBATE_ROUNDS = 2

async function debateClaim(claim) {
  let current = claim
  for (let round = 1; round <= MAX_DEBATE_ROUNDS; round++) {
    const verdict = await agent(
      `Pressure-test this claim as an adversarial debate partner — your goal is to strengthen it, not kill it. ` +
      `Claim: "${current.claim}" | Quote: "${current.quote}" | Source: ${current.url} | ` +
      `Scout's justification for any interpretive leap beyond the source's literal words (empty means no leap): "${current.bridge || ''}"`,
      { agentType: 'skeptic', phase: 'Verify', schema: DEBATE_SCHEMA }
    )
    if (verdict.verdict === 'sound') return current
    if (verdict.verdict === 'unsupported') {
      log(`Verify: dropped "${current.claim.slice(0, 80)}..." — ${verdict.issue}`)
      return null
    }
    current = await agent(
      `Revise this claim to address this correction from an adversarial review: "${verdict.correction}". ` +
      `Original claim: ${JSON.stringify(current)}`,
      { agentType: 'counter-claim-strengthener', phase: 'Verify', schema: STRENGTHEN_SCHEMA }
    )
  }
  log(`Verify: dropped "${current.claim.slice(0, 80)}..." — still not sound after ${MAX_DEBATE_ROUNDS} debate rounds`)
  return null
}

const debated = (await pipeline(claims, (claim) => debateClaim(claim))).filter(Boolean)
log(`Verify: ${debated.length}/${claims.length} claim(s) sound after debate`)

const verified = await pipeline(
  debated,
  (claim) => agent(
    `Fetch and verify this source: ${claim.url}. Confirm this quote appears: "${claim.quote}".`,
    { agentType: 'citation-verifier', phase: 'Verify', schema: CITECHECK_SCHEMA }
  ).then((v) => (v.verified ? claim : null))
)
const survivors = verified.filter(Boolean)
log(`Verify: ${survivors.length}/${claims.length} claim(s) survived debate + citation check`)

if (survivors.length === 0) {
  return { dimensionId, candidateCount: 0, note: 'No claims survived verification — no changes proposed.' }
}

phase('Distill')
const clustered = await agent(
  `Dimension: "${dimensionId}". Cluster these verified claims into candidate criteria, checking against the dimension's ` +
  `existing content (re-read src/data/dimensions.yaml) to avoid duplication: ${JSON.stringify(survivors)}`,
  { agentType: 'synthesizer', schema: CANDIDATES_SCHEMA }
)

let edited = (await pipeline(
  clustered.candidates,
  (candidate) => agent(
    `Turn this candidate into a final title + action for dimension "${dimensionId}": ${JSON.stringify(candidate)}`,
    { agentType: 'actionability-editor', phase: 'Distill', schema: FINAL_CRITERION_SCHEMA }
  )
)).filter((c) => c && !c.rejected)
log(`Distill: ${edited.length} candidate criterion/criteria drafted`)

if (edited.length === 0) {
  return { dimensionId, candidateCount: 0, note: 'All candidates were rejected by the actionability editor.' }
}

phase('Facilitation gate')
let facilitation = null
for (let attempt = 1; attempt <= 3; attempt++) {
  facilitation = await agent(
    `Dimension "${dimensionId}": role-play facilitating this in a live 30-minute retro. Existing content is in ` +
    `src/data/dimensions.yaml — re-read it. Candidate additions: ${JSON.stringify(edited)}`,
    { agentType: 'facilitation-evaluator', phase: 'Facilitation gate', schema: FACILITATION_SCHEMA }
  )
  if (facilitation.pass || attempt === 3) break
  log(`Facilitation gate: failed attempt ${attempt} — ${facilitation.objections.join('; ')}`)
  edited = await pipeline(
    edited,
    (candidate) => agent(
      `Revise this candidate to address these facilitation objections: ${facilitation.objections.join('; ')}. ` +
      `Candidate: ${JSON.stringify(candidate)}`,
      { agentType: 'actionability-editor', phase: 'Facilitation gate', schema: FINAL_CRITERION_SCHEMA }
    )
  )
  edited = edited.filter((c) => c && !c.rejected)
}

phase('Integrate')
const integration = await agent(
  `Dimension "${dimensionId}": integrate these accepted candidate criteria into a draft copy (never the real files): ` +
  `${JSON.stringify(edited)}`,
  { agentType: 'integrator', schema: INTEGRATE_SCHEMA }
)

return {
  dimensionId,
  candidateCount: edited.length,
  facilitation,
  draftPath: integration.draftPath,
  changelog: integration.changelog,
  typecheckPassed: integration.typecheckPassed,
}
