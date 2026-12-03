#!/usr/bin/env python3
"""Check the ChainLogic handoff package. Does not launch Codex or test the product.

Requires Python 3.11+. Reads only local files. Prints JSON; exits nonzero on failure.
Use --check-baseline to check source snapshots before any intentional plan changes.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
import tomllib


def validate(root: Path, baseline: bool = False) -> dict:
    checks: list[dict] = []

    def check(name: str, passed: bool, detail: str) -> None:
        checks.append({'check': name, 'passed': bool(passed), 'detail': detail})

    try:
        plan = json.loads((root / 'docs/buildmap/chainlogic-plan-v2.json').read_text('utf-8'))
        assignment = json.loads((root / 'docs/agent-assignments.json').read_text('utf-8'))
        config = tomllib.loads((root / '.codex/config.toml').read_text('utf-8'))
        roles = {}
        role_paths = sorted((root / '.codex/agents').glob('*.toml'))
        duplicate_names = []
        for path in role_paths:
            role = tomllib.loads(path.read_text('utf-8'))
            name = role.get('name', '')
            if name in roles:
                duplicate_names.append(name)
            roles[name] = (path, role)
        check('parse_sources', True, 'Plan/assignments JSON and five TOML files parsed.')
    except (OSError, ValueError) as exc:
        check('parse_sources', False, str(exc))
        return {'ok': False, 'scope': 'bootstrap only; not Codex runtime or product tests', 'checks': checks}

    expected_roles = {'chainlogic_engineer', 'chainlogic_product', 'chainlogic_security', 'chainlogic_adoption'}
    check('agent_definitions', set(roles) == expected_roles and not duplicate_names,
          f'{len(roles)} unique role definitions; duplicate names: {duplicate_names}')
    required = {'name', 'description', 'developer_instructions'}
    valid_fields = all(set(role) == required and all(isinstance(role[key], str) and role[key].strip()
                       for key in required) and path.stem == name
                       for name, (path, role) in roles.items())
    check('agent_required_fields', valid_fields, 'Each role has name, description, instructions; filename matches name.')

    expected_config = {'agents': {'enabled': True, 'max_concurrent_threads_per_session': 3}}
    check('bounded_configuration', config == expected_config,
          'Only multi-agent enablement and concurrency are set; no permission, model or credential override.')

    tasks = plan.get('tasks', [])
    task_ids = [task['id'] for task in tasks]
    assigned = list(assignment['coordinator']['taskIds'])
    for agent in assignment['agents']:
        assigned.extend(agent['taskIds'])
    check('task_coverage', len(task_ids) == 21 and len(task_ids) == len(set(task_ids))
          and len(assigned) == len(set(assigned)) and set(assigned) == set(task_ids),
          f'{len(task_ids)} plan tasks; {len(assigned)} assignments; exactly one primary owner per task.')

    referenced_paths = [assignment['plan']] + [a['config'] for a in assignment['agents']]
    refs_exist = all((root / p).is_file() for p in referenced_paths)
    names_agree = {a['name'] for a in assignment['agents']} == expected_roles
    config_refs_agree = all(Path(a['config']).stem == a['name'] for a in assignment['agents'])
    check('reference_integrity', refs_exist and names_agree and config_refs_agree,
          'All plan and role paths exist and names agree.')

    phases = {p['id'] for p in plan['phases']}
    graph = {task['id']: task['dependencies'] for task in tasks}
    edges_valid = all(task['phase'] in phases and all(dep in graph and dep != task['id']
                      for dep in task['dependencies']) for task in tasks)
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(node: str) -> bool:
        if node in visiting:
            return False
        if node in visited:
            return True
        visiting.add(node)
        for dep in graph[node]:
            if dep not in graph or not visit(dep):
                return False
        visiting.remove(node)
        visited.add(node)
        return True

    acyclic = edges_valid and all(visit(node) for node in graph)
    check('dependency_graph', acyclic and len(phases) == 6,
          f'{len(phases)} phases; every dependency resolves; graph must be acyclic.')

    mandatory = ['AGENTS.md', 'START_HERE.md', 'README.md', 'docs/EXECUTION.md',
                 'docs/ASSIGNMENTS.md', 'docs/SOURCES.md', 'docs/buildmap/BUILD_MAP.md',
                 'docs/buildmap/ChainLogic_Build_Map.html', '.gitignore']
    missing = [p for p in mandatory if not (root/p).is_file()]
    check('handoff_files', not missing, 'Missing files: ' + ', '.join(missing) if missing else 'All handoff files exist.')

    if baseline:
        provenance = json.loads((root / 'docs/BOOTSTRAP_SOURCE_HASHES.json').read_text('utf-8'))
        altered = [path for path, digest in provenance['files'].items()
                   if hashlib.sha256((root/path).read_bytes()).hexdigest() != digest]
        check('unchanged_buildmap_sources', not altered,
              'Baseline differs: ' + ', '.join(altered) if altered else 'Three source snapshots match their original SHA-256 digests.')
        entities = [assignment['coordinator'], *assignment['agents']]
        unstarted = (assignment['executionState'] == 'prepared_not_started'
                     and all(a['started'] is False and a['runtimeAgentId'] is None for a in entities)
                     and all(t['status'] == 'unknown' for t in tasks))
        check('honest_initial_state', unstarted,
              'No runtime IDs, running agents or completed product tasks are fabricated in the initial package.')

    return {'ok': all(c['passed'] for c in checks),
            'scope': 'bootstrap only; not Codex runtime or product tests',
            'checks': checks}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-baseline', action='store_true',
                        help='Compare with initial snapshots; use before deliberate changes to the plan.')
    args = parser.parse_args()
    result = validate(Path(__file__).resolve().parents[1], args.check_baseline)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
