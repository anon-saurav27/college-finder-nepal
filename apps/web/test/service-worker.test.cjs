const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

test('worker ignores API, background and cross-origin requests', () => {
  const handlers = {};
  const origin = 'https://campus.example';
  runInNewContext(readFileSync(require.resolve('../public/sw.js'),'utf8'), {
    URL, self:{location:{origin},addEventListener:(event,fn)=>{handlers[event]=fn;}},
  });
  for (const [method,mode,url] of [
    ['GET','navigate',origin+'/api/v1/applications/my'],['POST','navigate',origin+'/login/student'],
    ['GET','cors',origin+'/dashboard/student'],['GET','navigate','https://other.example/'],
  ]) handlers.fetch({request:{method,mode,url},respondWith:()=>assert.fail('Request intercepted')});
});
