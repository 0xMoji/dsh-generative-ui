import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const protocolRoot = fileURLToPath(new URL('.', import.meta.url))
const schemaRoot = join(protocolRoot, 'schemas')
const fixtureRoot = join(protocolRoot, 'fixtures')
const schemaFiles = (await readdir(schemaRoot)).filter(file => file.endsWith('.json')).sort()
const fixtureFiles = (await readdir(fixtureRoot)).filter(file => file.endsWith('.json')).sort()

function readJson(path) {
  return readFile(path, 'utf8').then(text => JSON.parse(text))
}

const schemas = await Promise.all(schemaFiles.map(async file => [file, await readJson(join(schemaRoot, file))]))
for (const [file, value] of schemas) {
  assert(value.$schema === 'https://json-schema.org/draft/2020-12/schema', `${file}: unsupported schema dialect`)
  assert(value.$id, `${file}: missing $id`)
}

const fixtures = Object.fromEntries(await Promise.all(
  fixtureFiles.map(async file => [file, await readJson(join(fixtureRoot, file))]),
))
const surface = fixtures['expense-review.surface.json']
const interaction = fixtures['expense-review.interaction.json']
const patch = fixtures['expense-review.patch.json']
const receipt = fixtures['expense-review.receipt.json']

validateSurface(surface)
validateInteraction(interaction, surface)
validatePatch(patch, surface)
validateReceipt(receipt, interaction, patch)
console.log(`validated ${schemaFiles.length} schemas and ${fixtureFiles.length} fixtures`)

function validateSurface(value) {
  required(value, ['protocol_version', 'surface_id', 'component_pack', 'presentation', 'root', 'state', 'actions', 'fallback'], 'surface')
  assert(value.protocol_version === '0.1', 'surface: protocol_version must be 0.1')
  assert(value.presentation.fallback_text.length > 0, 'surface: fallback_text must not be empty')
  const nodeIds = new Set()
  walkNode(value.root, nodeIds, value.actions, 'surface.root')
  const actionIds = new Set(value.actions.map(action => action.id))
  assert(actionIds.size === value.actions.length, 'surface: action ids must be unique')
  for (const id of value.fallback.action_ids ?? []) {
    assert(actionIds.has(id), `surface: fallback references unknown action ${id}`)
  }
}

function walkNode(node, nodeIds, actions, path) {
  assert(!nodeIds.has(node.id), `${path}: duplicate node id ${node.id}`)
  nodeIds.add(node.id)
  if (node.action_id !== undefined) {
    assert(actions.some(action => action.id === node.action_id), `${path}: unknown action ${node.action_id}`)
  }
  for (const [index, child] of (node.children ?? []).entries()) {
    walkNode(child, nodeIds, actions, `${path}.children[${index}]`)
  }
}

function validateInteraction(value, surface) {
  required(value, [
    'protocol_version', 'event_id', 'idempotency_key', 'surface_id', 'surface_revision',
    'component_id', 'action_id', 'action_kind', 'payload', 'state', 'source',
  ], 'interaction')
  assert(value.protocol_version === '0.1', 'interaction: protocol_version must be 0.1')
  assert(value.surface_id === surface.surface_id, 'interaction: surface_id must match surface')
  assert(value.surface_revision === 0, 'interaction: fixture must target revision 0')
  assert(value.source === 'user', 'interaction: source must be user')
  assert(surface.actions.some(action => action.id === value.action_id), 'interaction: action id is not declared by surface')
  assert(value.component_id === 'expense-approve-button', 'interaction: fixture must identify the approving button')
}

function validatePatch(value, surface) {
  required(value, ['protocol_version', 'patch_id', 'surface_id', 'base_revision', 'operations'], 'patch')
  assert(value.protocol_version === '0.1', 'patch: protocol_version must be 0.1')
  assert(value.surface_id === surface.surface_id, 'patch: surface_id must match surface')
  assert(value.base_revision === 0, 'patch: fixture must apply to revision 0')
  assert(value.operations.some(operation => operation.op === 'set_status' && operation.status === 'submitted'), 'patch: fixture must submit the surface')
}

function validateReceipt(value, interaction, patch) {
  required(value, ['protocol_version', 'surface_id', 'event_id', 'status', 'revision'], 'receipt')
  assert(value.protocol_version === '0.1', 'receipt: protocol_version must be 0.1')
  assert(value.surface_id === interaction.surface_id, 'receipt: surface_id must match interaction')
  assert(value.event_id === interaction.event_id, 'receipt: event_id must match interaction')
  assert(value.status === 'accepted', 'receipt: fixture must be accepted')
  assert(value.revision === patch.base_revision + 1, 'receipt: revision must advance exactly once')
}

function required(value, keys, label) {
  assert(value !== null && typeof value === 'object', `${label}: expected object`)
  for (const key of keys) assert(Object.hasOwn(value, key), `${label}: missing ${key}`)
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}
