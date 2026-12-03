import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,t} from '../src/i18n.js';
test('new keys are translated in all 8 languages',()=>{
  for(const k of ['newFolder','next','prev','script','scriptPath','scriptArgs','scriptNotice','scriptConfirm','scriptImportConfirm'])
    for(const l of languages) assert.notEqual(t(k,l),k,`${k}/${l}`);
  assert.equal(languages.length,8);
});
