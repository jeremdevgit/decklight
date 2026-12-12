import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,t} from '../src/i18n.js';
test('new keys are translated in all 8 languages',()=>{
  for(const k of ['newFolder','next','prev','script','scriptPath','scriptArgs','scriptNotice','scriptConfirm','scriptImportConfirm','pageLimit','allKeysAssigned','needOnePage','needOneProfile','err_invalid_target','err_url_scheme','err_app_path','err_target_type','err_script_path','err_script_relative','err_script_not_found','err_script_batch','err_script_args'])
    for(const l of languages) assert.notEqual(t(k,l),k,`${k}/${l}`);
  assert.equal(languages.length,8);
});

test('update strings exist in all 8 languages',()=>{
  for(const k of ['updates','update_available','update_install','update_later','update_download_page','update_downloading','update_downloading_unknown','update_installing','update_failed','update_auto','update_check_now','update_checking','update_none','update_check_failed','update_privacy'])
    for(const l of languages) assert.notEqual(t(k,l),k,`${k}/${l}`);
});
