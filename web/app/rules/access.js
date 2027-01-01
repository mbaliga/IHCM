// A role is a reach (whose records) plus ticked permissions (what may be done with them), as in access-core.
export const PERMISSIONS = {
  'pay.see': 'See pay amounts', 'pay.change': 'Change pay', 'pay.export': 'Export for payroll',
  'time.dates': 'See leave dates', 'time.reasons': 'See leave reasons',
  'people.journeys': 'See joining and leaving', 'people.contact': 'See home address and phone',
  'talent.see': 'See goals and reviews', 'letters.issue': 'Issue letters', 'setup.manage': 'Set up the company',
  'people.edit': 'Add and change people', 'pay.run': 'Run payroll', 'hiring.manage': 'Run hiring',
  'assets.manage': 'Give out and take back assets', 'helpdesk.answer': 'Answer helpdesk requests', 'reports.see': 'See company reports',
};
export const REACHES = ['self', 'team', 'department', 'organisation'];
export const BUILT_IN = {
  employee: { name: 'Employee', reach: 'self', can: ['pay.see', 'time.dates', 'time.reasons', 'talent.see', 'people.contact'] },
  manager: { name: 'Manager', reach: 'team', can: ['time.dates', 'time.reasons', 'talent.see'] },
  hr: { name: 'HR operations', reach: 'organisation', can: ['time.dates', 'people.journeys', 'people.contact', 'talent.see', 'letters.issue', 'people.edit', 'hiring.manage', 'assets.manage', 'helpdesk.answer', 'reports.see'] },
  payroll: { name: 'Payroll', reach: 'organisation', can: ['pay.see', 'pay.change', 'pay.export', 'time.dates', 'people.journeys', 'pay.run', 'helpdesk.answer', 'reports.see'] },
  superadmin: { name: 'Superadmin', reach: 'organisation', can: Object.keys(PERMISSIONS) },
};

const inReach = (reach, viewer, target) =>
  viewer.id === target.id || reach === 'organisation' ||
  (reach === 'team' && target.managerId === viewer.id) ||
  (reach === 'department' && target.team === viewer.team);

/** True when any role the viewer holds reaches the target and carries the permission. */
export const may = (roles, viewer, permission, target = viewer) =>
  viewer.roles.some((id) => roles[id]?.can.includes(permission) && inReach(roles[id].reach, viewer, target));

/** Nobody changes their own access, and the last superadmin stays one. */
export function refuseAccessChange(actor, target, roleId, grant, people) {
  if (actor.id === target.id) return 'You cannot change your own access.';
  if (roleId === 'superadmin' && !grant && people.filter((p) => p.roles.includes('superadmin')).length <= 1) return 'One superadmin always stays.';
  return null;
}
