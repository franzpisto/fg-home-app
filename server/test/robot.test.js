import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowed, isControllable, prepare } from '../config.js';
test('i sensori del robot sono ammessi solo se esiste il vacuum', () => {
  assert.equal(isAllowed('sensor.robi_battery'), false);
  prepare([{ entity_id: 'vacuum.robi' }, { entity_id: 'sensor.altro_x' }, { entity_id: 'vacuum.altro_robot' }]);
  assert.equal(isAllowed('vacuum.robi'), true);
  assert.equal(isAllowed('sensor.robi_battery'), true);
  assert.equal(isAllowed('image.robi_casa'), true);
  assert.equal(isAllowed('sensor.robin_battery'), false);
  assert.equal(isAllowed('switch.robi_child_lock'), false);
  assert.equal(isAllowed('vacuum.altro_robot'), false);
  assert.equal(isAllowed('sensor.altro_robot_battery'), false);
  assert.equal(isControllable('vacuum.robi'), false);
});

import { parseRooms, plan } from '../robot.js';
import { cleanRobot } from '../agenda.js';
const ST = new Map([['vacuum.robi', { attributes: { fan_speed_list: ['quiet', 'balanced'] } }], ['select.robi_mop_intensity', { attributes: { options: ['off', 'low'] } }]]);
const RM = parseRooms({ 'vacuum.robi': { maps: [{ flag: 0, name: 'Casa', rooms: { 16: 'Cucina', 17: 'Bagno' } }] } }, 'vacuum.robi');
test('stanze da get_maps', () => assert.deepEqual(RM, [{ id: 16, name: 'Cucina', map: 0 }, { id: 17, name: 'Bagno', map: 0 }]));
test('comandi robot: solo quelli validi', () => {
  const go = (b) => plan({ entity_id: 'vacuum.robi', ...b }, ST, RM);
  assert.deepEqual(go({ service: 'rooms', segments: [17], repeat: 2 }), ['vacuum', 'send_command', { entity_id: 'vacuum.robi', command: 'app_segment_clean', params: [{ segments: [17], repeat: 2 }] }]);
  assert.equal(go({ service: 'rooms', segments: [99] }), null);
  assert.equal(go({ service: 'rooms', segments: [16], repeat: 9 }), null);
  assert.deepEqual(go({ service: 'water', value: 'low' }), ['select', 'select_option', { entity_id: 'select.robi_mop_intensity', option: 'low' }]);
  assert.equal(go({ service: 'fan', value: 'max' }), null);
  assert.equal(go({ service: 'send_command' }), null);
  assert.equal(plan({ entity_id: 'vacuum.altro', service: 'start' }, ST, RM), null);
});
test('impostazioni pianta ripulite', () => assert.deepEqual(cleanRobot({ rooms: { 16: 'cucina', x: 'y' }, base: { x: 5, y: 9 }, align: { x: 0, y: 0, w: 300, rot: 45 } }), { rooms: { 16: 'cucina' }, base: { x: 5, y: 9 } }));
