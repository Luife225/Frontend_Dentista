import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

async function loadTsModule(relPath, replacements = []) {
  let source = await readFile(new URL(relPath, import.meta.url), 'utf8')
  for (const [target, replacement] of replacements) {
    source = source.replace(target, replacement)
  }
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
}

const moduleAccessSource = await readFile(new URL('../src/routes/moduleAccess.ts', import.meta.url), 'utf8')
const moduleAccessJs = ts.transpileModule(moduleAccessSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const moduleAccessUrl = `data:text/javascript;base64,${Buffer.from(moduleAccessJs).toString('base64')}`

const registryUrlSource = (await readFile(new URL('../src/utils/coroVozDomRegistry.ts', import.meta.url), 'utf8')).replace(
  "'../routes/moduleAccess'",
  `'${moduleAccessUrl}'`,
)
const registryJs = ts.transpileModule(registryUrlSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const registryUrl = `data:text/javascript;base64,${Buffer.from(registryJs).toString('base64')}`

const { COROVOZ_TARGETS, ROLE_ONBOARDING_TOURS, isTargetAllowedForRole } = await import(registryUrl)
const { matchAutonomousScreenAction } = await loadTsModule('../src/utils/coroVozScreenAgent.ts', [
  ["'../routes/moduleAccess'", `'${moduleAccessUrl}'`],
  ["'./coroVozDomRegistry'", `'${registryUrl}'`],
])

// 1. Permisos de elementos por rol
assert.equal(isTargetAllowedForRole('ADMIN_CLINICA', 'consultorio-tab-usuarios'), true)
assert.equal(isTargetAllowedForRole('ODONTOLOGO', 'consultorio-tab-usuarios'), false)
assert.equal(isTargetAllowedForRole('RECEPCIONISTA', 'consultorio-btn-new-user'), false)
assert.equal(isTargetAllowedForRole('ODONTOLOGO', 'nav-teleodontologia'), true)

// 2. Recorridos oficiales por rol
for (const role of ['ADMIN_CLINICA', 'ODONTOLOGO', 'RECEPCIONISTA']) {
  for (const step of ROLE_ONBOARDING_TOURS[role]) {
    assert.ok(COROVOZ_TARGETS[step.targetId])
    assert.equal(isTargetAllowedForRole(role, step.targetId), true)
  }
}

// 3. Percepción autónoma sobre la vista de Pacientes (ej. Mateo Luna Demo)
const patientScreen = {
  route: '/app/pacientes',
  headings: ['Pacientes', 'Mateo Luna Demo'],
  controls: [
    { targetId: 'nav-agenda', label: 'Agenda', kind: 'nav', disabled: false },
    { targetId: 'auto-1', label: 'Historia clínica', kind: 'tab', disabled: false },
    { targetId: 'auto-2', label: 'Odontograma', kind: 'tab', disabled: false },
    { targetId: 'auto-3', label: 'Radiografías', kind: 'tab', disabled: false },
    { targetId: 'auto-4', label: 'Teleconsulta', kind: 'button', disabled: false },
  ],
  visibleFacts: ['Saldo pendiente: S/ 0.00'],
}

const openOdonto = matchAutonomousScreenAction('abre su odontograma', patientScreen, 'ODONTOLOGO', 'Mateo Luna Demo')
assert.equal(openOdonto?.kind, 'click')
assert.equal(openOdonto?.targetId, 'auto-2')

const openXray = matchAutonomousScreenAction('muéstrame sus radiografías', patientScreen, 'ODONTOLOGO', 'Mateo Luna Demo')
assert.equal(openXray?.kind, 'click')
assert.equal(openXray?.targetId, 'auto-3')

const describeView = matchAutonomousScreenAction('¿qué puedo hacer aquí en esta pantalla?', patientScreen, 'ODONTOLOGO', 'Mateo Luna Demo')
assert.equal(describeView?.kind, 'describe_screen')
assert.ok(describeView?.explanation.includes('Mateo Luna Demo'))

console.log('Guía visual y autonomía DOM de CoroVoz verificadas correctamente.')
