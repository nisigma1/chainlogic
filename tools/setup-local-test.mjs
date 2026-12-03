// Provision synthetic accounts for a real LOCAL Compellio installation. No external calls.
import { Store } from '../dist/store.js';
if(process.env.CHAINLOGIC_SETUP_TEST_ACCOUNTS!=='yes'||!process.env.CHAINLOGIC_DATA_DIR){console.error('Set CHAINLOGIC_SETUP_TEST_ACCOUNTS=yes and a NEW CHAINLOGIC_DATA_DIR.');process.exit(2);}
process.umask(0o077);const store=new Store(process.env.CHAINLOGIC_DATA_DIR,'live');
try{
 const accounts=store.provisionTestAccounts('ChainLogic · Local integration test');
 for(const {email,password} of accounts) console.log(`${email} ${password}`);
 console.log('Save these generated passwords privately. This script will not overwrite accounts.');
}finally{store.close();}
