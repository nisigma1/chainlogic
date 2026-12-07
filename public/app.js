import qrcode from './vendor/qrcode.js';

const $=id=>document.getElementById(id);
const state={session:null,request:0,verifying:false,reference:null,referenceRequest:null};
const versionLink=/^\/r\/([a-f0-9-]{36})\/([1-9][0-9]{0,8})$/.exec(location.pathname);
const verificationQuery=versionLink?'?'+new URLSearchParams({ref:versionLink[0]}):'';
if(versionLink){
 $('linkedVersion').hidden=false;
 $('linkedVersionLabel').textContent=`Lidhja hap versionin v${versionLink[2]}`;
}
const fileLimit=25*1024*1024;
const receiptLimit=6144;
const confirmCode=/^[a-f0-9]{64}$/;
const errors={
 invalid_credentials:'Emaili ose fjalëkalimi nuk është i saktë.',
 authentication_required:'Sesioni ka skaduar. Hyr përsëri.',
 rate_limited:'Janë bërë shumë tentativa hyrjeje. Provo më vonë.',
 not_found:'Ky version nuk gjendet ose nuk ke qasje në të.',
 invalid_export:'Zgjidh një dëftesë të vlefshme të ChainLogic.',
 invalid_json:'Dëftesa nuk lexohet. Zgjidh skedarin e shkarkuar nga ChainLogic.',
 duplicate_json_key:'Dëftesa përmban të dhëna të përsëritura. Kërko dëftesën origjinale.',
 invalid_receipt:'Dëftesa nuk ka formatin e duhur.',
 receipt_changed:'Kodi i konfirmimit nuk përputhet me këtë dëftesë. Kontrollo që të dyja të jenë nga i njëjti dorëzim.',
 linked_version_mismatch:'Dëftesa i përket një versioni tjetër. Zgjidh dëftesën e versionit që tregon lidhja ose hiqe lidhjen.',
 invalid_version_link:'Lidhja e versionit nuk lexohet. Hape përsëri nga dorëzimi.',
 manifest_not_anchored:'Dëftesa nuk përputhet me provën e këtij versioni në blockchain. Kontrolli i dokumentit u ndal.',
 invalid_receipt_fingerprint:'Vendos kodin e konfirmimit me 64 shenja.',
 environment_mismatch:'Dëftesa i përket një mjedisi tjetër.',
 version_unconfirmed:'Ky version ende nuk është konfirmuar.',
 original_file_mismatch:'Raporti i vjetër nuk përputhet me versionin e lidhur me këtë gjurmë.',
 invalid_reference:'Kontrollo raportin e vjetër dhe gjurmën e dëftesës.',
 unsupported_file_type:'Zgjidh një skedar në njërin nga formatet e listuara.',
 file_format_mismatch:'Përmbajtja e skedarit nuk përputhet me formatin e emrit. Zgjidh skedarin e eksportuar në formatin e duhur.',
 invalid_filename:'Emri i skedarit nuk pranohet. Përdor një emër deri në 180 shenja, pa karaktere të rezervuara.',
 wrong_network:'Rrjeti lokal nuk përputhet me konfigurimin.',
 rpc_failure:'Rrjeti i provës nuk u përgjigj siç pritej.',
 registry_unavailable:'Registry nuk përgjigjet. Provo regjistrimin përsëri kur shërbimi të jetë gati.',
 request_timeout:'Shërbimi i provës nuk u përgjigj në kohë.',
 revision_conflict:'Dokumenti ka një version më të ri. Rihap regjistrimin dhe zgjidh dokumentin përsëri.',
 reconciliation_required:'Një regjistrim kërkon sqarim. Hap “Kontrollo gjendjen” te dokumenti përkatës.',
 submission_outcome_unconfirmed:'Regjistrimi nuk u konfirmua. Gjendja duhet sqaruar para një regjistrimi tjetër.',
};
const errorText=e=>errors[e.code]||e.message||'Veprimi dështoi.';
function node(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
function button(text,fn,className='ghost'){const b=node('button',text,className);b.type='button';b.addEventListener('click',fn);return b;}
function notify(text,error=false){$('globalMessage').textContent=text;$('globalMessage').className=`global-message${error?' error':''}`;$('globalMessage').hidden=false;}
async function api(path,options={}){
 const sessionToken=state.session?.csrf;
 const headers=new Headers(options.headers);if(options.method&&options.method!=='GET'&&state.session?.csrf)headers.set('x-csrf-token',state.session.csrf);
 let response;try{response=await fetch(path,{...options,headers,credentials:'same-origin'});}catch{
  const error=new Error('Serveri nuk u përgjigj. Provo përsëri.');
  error.code='network_unavailable';
  throw error;
 }
 let data;try{data=await response.json();}catch{throw new Error('Përgjigje e papritur nga serveri.');}
 if(response.status===401&&data.error==='authentication_required'&&sessionToken&&sessionToken===state.session?.csrf){
  state.session={environment:state.session.environment,authenticated:false,projects:[]};
  clearOperatorDocuments();
  clearVerification();
  $('registration').close();
  $('openRegistration').hidden=true;
  $('accountName').hidden=true;
  $('projectName').hidden=true;
  $('workspace').hidden=true;
  $('workspaceViews').hidden=true;
  $('logout').hidden=true;
  $('guestNavigation').hidden=false;
  $('loginView').hidden=false;
  $('loginError').textContent=errors.authentication_required;
  $('email').focus();
 }
 if(!response.ok){const e=new Error(errors[data.error]||data.error||'Veprimi dështoi.');e.code=data.error;e.fromServer=true;throw e;}return data;
}

function updateVerification(){
 const ready=Boolean(state.reference);
 for(const [id,empty] of [['receiptInput','Asnjë dëftesë e zgjedhur'],['candidateInput','Asnjë skedar i zgjedhur']]){
  $(id+'Name').textContent=$(id).files[0]?.name??empty;
  $(id).disabled=state.verifying;
 }
 $('candidateInput').disabled=state.verifying||!ready;
 $('referencePanel').dataset.ready=String(ready);
 $('candidatePanel').dataset.ready=String(ready);
 $('referenceInputs').hidden=ready;
 $('acceptedReceipt').hidden=!ready;
 $('candidateInputs').hidden=!ready;
 $('candidateWaiting').hidden=ready;
 $('changeReference').disabled=state.verifying;
 $('receiptLoading').hidden=!state.referenceRequest;
 $('trustedDigest').disabled=state.verifying;
 $('verifyButton').disabled=state.verifying||!ready||!$('candidateInput').files.length;
 $('verifyButton').textContent=state.verifying?'Po kontrollohet…':'Kontrollo raportin';
 $('verifyHint').textContent=state.verifying?'Po lexohet prova e versionit.':'';
}
function clearReference(){
 state.referenceRequest?.abort();
 state.referenceRequest=null;
 state.reference=null;
 $('acceptedReceipt').hidden=true;
 $('acceptedDocument').textContent='';
 $('acceptedRevision').textContent='';
 $('acceptedFilename').textContent='';
 $('receiptError').textContent='';
 $('retryReceipt').hidden=true;
 $('trustedDigest').removeAttribute('aria-invalid');
}
function showCodeFormatError(){
 $('receiptError').textContent=errors.invalid_receipt_fingerprint;
 $('trustedDigest').setAttribute('aria-invalid','true');
}
async function checkReference(){
 clearReference();
 resetResult();
 const file=$('receiptInput').files[0],pin=$('trustedDigest').value.trim().toLowerCase();
 if(!file)return;
 if(file.size<1||file.size>receiptLimit){
  $('receiptError').textContent='Zgjidh skedarin e dëftesës të shkarkuar nga ChainLogic.';
  return;
 }
 if(!confirmCode.test(pin)){
  if(pin.length>=64)showCodeFormatError();
  return;
 }
 const controller=new AbortController();
 state.referenceRequest=controller;
 updateVerification();
 let advanceFocus=false;
 try{
  const reference=await api('/api/verify/receipt'+verificationQuery,{method:'POST',headers:{'content-type':'application/json','x-chainlogic-receipt-digest':pin},body:file,signal:controller.signal});
  if(state.referenceRequest!==controller)return;
  state.reference={...reference,pin,file};
  $('acceptedRevision').textContent='Versioni v'+reference.revision;
  $('acceptedDocument').textContent=reference.title;
  $('acceptedFilename').textContent=reference.filename;
  advanceFocus=$('referenceInputs').contains(document.activeElement);
 }catch(error){
  if(state.referenceRequest!==controller)return;
  $('receiptError').textContent=errorText(error);
  if(error.code==='receipt_changed')$('trustedDigest').setAttribute('aria-invalid','true');
  $('retryReceipt').hidden=!(error.code==='network_unavailable'||error.code==='server_busy'||error.code==='internal_error');
 }finally{
  if(state.referenceRequest===controller){
   state.referenceRequest=null;
   updateVerification();
   if(advanceFocus&&!$('verificationWorkspace').hidden){
    $('candidateInput').focus({preventScroll:true});
    $('candidatePanel').scrollIntoView({block:'nearest'});
   }
  }
 }
}
function resetResult(){
 state.request++;
 $('verificationResult').hidden=true;
 $('verificationResult').replaceChildren();
 $('verifyForm').hidden=false;
 $('verifyError').textContent='';
 updateVerification();
}
function clearVerification(){
 $('verifyForm').reset();
 clearReference();
 resetResult();
}
function changeVerificationReference(){
 clearVerification();
 $('receiptInput').focus();
}
$('changeReference').addEventListener('click',changeVerificationReference);
function showWorkspaceView(documents){
 $('workspace').dataset.view=documents?'documents':'verify';
 $('operatorDocuments').hidden=!documents;
 $('verificationWorkspace').hidden=documents;
 $('openRegistration').hidden=!documents;
 $('showDocuments').setAttribute('aria-pressed',String(documents));
 $('showVerification').setAttribute('aria-pressed',String(!documents));
 $('workspaceHeading').textContent=documents?'Raportet e OJQ-së':'Kontrollo një raport të dorëzuar';
 $('workspaceIntro').textContent=documents
  ?'Regjistro një raport ose hap një version të mëparshëm për të marrë dëftesën e tij.'
  :'Përdor dëftesën dhe kodin që more veçmas për të kontrolluar skedarin.';
}
$('showDocuments').addEventListener('click',()=>showWorkspaceView(operatorProjects().length>0));
$('showVerification').addEventListener('click',()=>showWorkspaceView(false));
async function session(){
 state.session=await api('/api/session');
 const active=state.session.authenticated;
 $('modeBadge').textContent=state.session.environment==='demo'?'DEMO · SIMULATOR':state.session.localAnvil?'Compellio · Anvil lokal':'Compellio · Blockchain lokal';
 $('guestNavigation').hidden=active;
 $('loginView').hidden=active;
 $('workspace').hidden=!active;
 $('logout').hidden=!active;
 const canRegister=operatorProjects().length>0;
 const projects=state.session.projects??[];
 $('workspaceViews').hidden=!canRegister;
 $('accountName').hidden=!active;
 $('accountName').textContent=active?(canRegister?'Operator':projects.length?'Auditor':state.session.user?.name??''):'';
 $('accountName').title=state.session.user?.name??'';
 $('projectName').hidden=!active||!projects.length;
 $('projectName').textContent=projects.length===1?projects[0].title:`${projects.length} projekte`;
 refreshOperatorProjects(canRegister);
 showWorkspaceView(canRegister&&!versionLink);
}
const operatorProjects=()=>state.session?.projects?.filter(project=>project.role==='operator')??[];
let documentLoad=0, projectDocuments=[], requiresReconciliation=false;
const versionStatus={confirmed:'I konfirmuar',pending:'Në pritje',uncertain:'Kërkon sqarim'};
function clearOperatorDocuments(){
 documentLoad++;
 projectDocuments=[];
 requiresReconciliation=false;
 $('operatorDocuments').hidden=true;
 $('documentProject').replaceChildren();
 $('documentSearch').value='';
 $('documentsList').replaceChildren();
 $('documentsStatus').textContent='';
 $('documentsCount').textContent='';
 $('resumeRegistration').hidden=true;
}
function refreshOperatorProjects(canRegister){
 clearOperatorDocuments();
 if(!canRegister)return;
 const projects=operatorProjects();
 $('documentProjectField').hidden=projects.length===1;
 $('documentProject').replaceChildren(...projects.map(project=>new Option(project.title,project.id)));
 void loadOperatorDocuments();
}
function renderOperatorDocuments(){
 const query=$('documentSearch').value.trim().toLowerCase();
 const matches=projectDocuments.filter(({title,filename,id})=>[title,filename,id].some(value=>value.toLowerCase().includes(query)));
 const rows=matches.map(item=>{
  const row=node('li',undefined,'document-row');
  const icon=node('span',undefined,'document-icon');
  icon.setAttribute('aria-hidden','true');
  const label=node('div',undefined,'document-label');
  label.append(node('strong',item.title),node('span',item.filename||'Pa emër skedari','small muted'));
  const version=node('div',undefined,'document-state');
  version.append(node('span',`v${item.revision} · ${versionStatus[item.status]??'Pa konfirmim'}`,
   item.status==='confirmed'?'version-token confirmed':'version-token'),
   node('span','ID '+item.id.slice(0,8),'small muted'));
  const actions=node('div',undefined,'document-actions');
  actions.append(button('Shiko versionet',()=>void openRegistration(item.id,true)),
   item.status==='confirmed'?button('Shto version',()=>void openRegistration(item.id)):
    button('Kontrollo gjendjen',()=>showRegistrationRecovery({documentId:item.id,revision:item.revision})));
  actions.querySelectorAll('button').forEach(b=>b.setAttribute('aria-label',`${b.textContent} · ${item.title} · ${item.id.slice(0,8)}`));
  row.append(icon,label,version,actions);
  return row;
 });
 $('documentsList').replaceChildren(...rows);
 const count=projectDocuments.length;
 $('documentsCount').textContent=count===0?'':query?`${matches.length} nga ${count} dokumente`:count===1?'1 dokument':count+' dokumente';
 $('documentsStatus').textContent=matches.length?'':query?'Nuk u gjet asnjë dokument për këtë kërkim.':'Ky projekt ende nuk ka dokumente. Përdor “Regjistro dokument” për të nisur.';
}
async function loadOperatorDocuments(){
 const project=$('documentProject').value;
 if(!project)return;
 const load=++documentLoad;
 $('resumeRegistration').hidden=!readAttempt(project);
 const search=$('documentSearch');
 search.disabled=true;
 $('documentsCount').textContent='';
 $('documentsList').replaceChildren();
 $('documentsStatus').textContent='Po ngarkohen dokumentet…';
 try{
  const data=await api('/api/projects/'+encodeURIComponent(project)+'/documents');
  if(load!==documentLoad)return;
  projectDocuments=data.documents;
  requiresReconciliation=data.requiresReconciliation;
  search.disabled=false;
  renderOperatorDocuments();
 }catch(error){
  if(load!==documentLoad)return;
  projectDocuments=[];
  $('documentsStatus').textContent=errorText(error)+' Përdor “Rifresko” për të provuar përsëri.';
 }
}
$('documentProject').addEventListener('change',()=>{
 $('documentSearch').value='';
 requiresReconciliation=false;
 void loadOperatorDocuments();
});
$('documentSearch').addEventListener('input',renderOperatorDocuments);
$('refreshDocuments').addEventListener('click',()=>void loadOperatorDocuments());
const registration=$('registration');
let registrationKey, registrationBusy=false, registrationLoad=0;
let registrationTarget, suggestedTitle='';
let recoveryTarget;
const localAttempts=new Map();
const attemptName=project=>`chainlogic-registration:${state.session?.user?.email}:${project}`;
function readAttempt(project){
 const name=attemptName(project);
 try{return sessionStorage.getItem(name)??localAttempts.get(name);}catch{return localAttempts.get(name);}
}
function storeAttempt(project,key){
 const name=attemptName(project);
 if(key)localAttempts.set(name,key);else localAttempts.delete(name);
 try{if(key)sessionStorage.setItem(name,key);else sessionStorage.removeItem(name);}catch{/* In-memory fallback. */}
}
function showRegistrationRecovery(target){
 registrationLoad++;
 recoveryTarget=target;
 $('registrationDelivery').hidden=true;
 $('registrationForm').hidden=true;
 $('versionHistory').hidden=true;
 $('registrationRecovery').hidden=false;
 $('registrationHeading').textContent='Regjistrimi i dokumentit';
 $('recoveryStatus').textContent=target.revision
  ?`Versioni v${target.revision} ende nuk është konfirmuar. Dëftesa nuk është gati për dorëzim.`
  :'Përgjigjja e regjistrimit mungon. Kontrollo gjendjen para një veprimi tjetër.';
 $('recheckRegistration').disabled=false;
 if(!registration.open)registration.showModal();
 $('recoveryTitle').focus();
}
$('resumeRegistration').addEventListener('click',()=>{
 const project=$('documentProject').value,key=readAttempt(project);
 if(key)showRegistrationRecovery({project,key});
});
$('recheckRegistration').addEventListener('click',async()=>{
 const target=recoveryTarget, active=state.session, control=$('recheckRegistration');
 control.disabled=true;
 $('recoveryStatus').textContent='Po kontrollohet gjendja e regjistrimit. Skedari nuk ridërgohet.';
 try{
  let result=target.key?await api('/api/projects/'+encodeURIComponent(target.project)+'/registration',{
   headers:{'idempotency-key':target.key},
  }):target;
  if(result.status!=='confirmed'){
   result=await api('/api/documents/'+encodeURIComponent(result.documentId)+'/versions/'+result.revision+'/recheck',{method:'POST'});
  }
  if(active!==state.session||target!==recoveryTarget)return;
  if(result.status==='confirmed'&&result.export){
   if(target.key)storeAttempt(target.project);
   else{
    const project=$('documentProject').value,key=readAttempt(project);
    if(key){
     const recent=await api('/api/projects/'+encodeURIComponent(project)+'/registration',{
      headers:{'idempotency-key':key},
     }).catch(()=>null);
     if(active!==state.session||target!==recoveryTarget)return;
     if(recent?.documentId===result.documentId&&recent.revision===result.revision)storeAttempt(project);
    }
   }
   $('registrationRecovery').hidden=true;
   if(registration.open){
    showDelivery(result.documentId,result.revision,result.export.receiptDigest,
     `Versioni v${result.revision} u konfirmua.`,result.filename);
    $('registrationStatus').focus();
   }
   void loadOperatorDocuments();
  }else{
   $('recoveryStatus').textContent=result.status==='pending'
    ?`Regjistrimi i v${result.revision} po kryhet ende. Kontrolloje përsëri pas pak.`
    :result.code==='no_retained_reference'
     ?`V${result.revision} mbetet pa konfirmim. Kontakto administratorin me ID-në ${result.documentId}; dëftesa kërkon referencën përkatëse në Registry.`
     :`V${result.revision} mbetet pa konfirmim. Dëftesa ende nuk mund të eksportohet.`;
  }
 }catch(error){
  if(active!==state.session||target!==recoveryTarget)return;
  $('recoveryStatus').textContent=target.key&&error.code==='not_found'
   ?'Regjistrimi ende nuk u gjet. Kjo nuk tregon nëse shkrimi ndodhi. Kontrolloje përsëri ose kontakto administratorin.'
   :'Prova e këtij regjistrimi nuk u konfirmua. Provo ta kontrollosh përsëri kur shërbimet të përgjigjen.';
 }finally{if(target===recoveryTarget)control.disabled=false;}
});
function updateRegistrationFile(){
 const file=$('registrationFile').files[0];
 const size=file&&(file.size<1024?`${file.size} B`:file.size<1024**2?`${(file.size/1024).toFixed(1)} KiB`:`${(file.size/1024**2).toFixed(1)} MiB`);
 $('registrationFileName').textContent=file?`${file.name} · ${size}`:'Asnjë skedar i zgjedhur';
 if(file&&!registrationTarget.documentId){
  const title=$('registrationTitle');
  if(!title.value.trim()||title.value===suggestedTitle){
   suggestedTitle=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim().slice(0,160);
   title.value=suggestedTitle;
  }
 }
}
async function openRegistration(documentId='',showHistory=false,latestRevision){
 const project=operatorProjects().find(item=>item.id===$('documentProject').value);
 const record=documentId?projectDocuments.find(item=>item.id===documentId):null;
 if(!project||(documentId&&!record))return;
 const key=readAttempt(project.id);
 if(!showHistory&&key){
  showRegistrationRecovery({project:project.id,key});
  return;
 }
 const load=++registrationLoad;
 const refreshVersion=Boolean(record&&!showHistory&&latestRevision===undefined&&!requiresReconciliation);
 registrationTarget={project:project.id,documentId,revision:latestRevision??0,title:record?.title??''};
 recoveryTarget=undefined;
 $('registrationRecovery').hidden=true;
 $('registrationForm').reset();
 $('registrationHeading').textContent=record?'Regjistro version të ri':'Regjistro dokument';
 $('registrationContext').textContent=record?`${record.title} · ${project.title}`:project.title;
 $('registrationError').textContent=!showHistory&&requiresReconciliation?errors.reconciliation_required:'';
 $('registrationTitleField').hidden=Boolean(record);
 $('registrationTitle').disabled=Boolean(record);
 $('registrationVersionHint').textContent=refreshVersion?'Po kontrollohet versioni më i fundit…':
  requiresReconciliation?'':`Versioni për regjistrim: v${registrationTarget.revision+1}`;
 $('submitRegistration').disabled=requiresReconciliation||refreshVersion;
 suggestedTitle='';
 $('registrationForm').hidden=false;
 $('registrationDelivery').hidden=true;
 $('versionHistory').hidden=true;
 $('deliveryFile').textContent='';
 $('issuedDigest').closest('details').open=false;
 $('issuedDigest').value='';
 $('issuedDigestStatus').textContent='';
 $('downloadReceipt').removeAttribute('href');
 $('downloadRegisteredFile').removeAttribute('href');
 $('registrationFileName').textContent='Asnjë skedar i zgjedhur';
 registrationKey=crypto.randomUUID();
 if(!registration.open)registration.showModal();
 if(showHistory){void openVersionHistory();return;}
 $('registrationFile').focus();
 if(!refreshVersion)return;
 try{
  const {versions:[latest]}=await api('/api/documents/'+encodeURIComponent(documentId));
  if(load!==registrationLoad||!registration.open)return;
  if(latest?.status!=='confirmed')throw new Error(errors.reconciliation_required);
  registrationTarget.revision=latest.revision;
  $('registrationVersionHint').textContent=`Versioni për regjistrim: v${latest.revision+1}`;
  $('submitRegistration').disabled=requiresReconciliation;
 }catch(error){
  if(load!==registrationLoad||!registration.open)return;
  $('registrationVersionHint').textContent='';
  $('registrationError').textContent=errorText(error);
 }
}
$('openRegistration').addEventListener('click',()=>void openRegistration());
$('closeRegistration').addEventListener('click',()=>registration.close());
registration.addEventListener('cancel',event=>{if(registrationBusy)event.preventDefault();});
$('historyAddVersion').addEventListener('click',()=>{
 const {documentId,revision}=registrationTarget;
 void openRegistration(documentId,false,revision);
});
function showDelivery(documentId,revision,digest,status,filename){
 const path='/api/documents/'+encodeURIComponent(documentId)+'/versions/'+revision;
 $('registrationStatus').textContent=status;
 $('deliveryFile').textContent=filename;
 $('downloadReceipt').href=path+'/receipt';
 $('downloadRegisteredFile').href=path+'/file';
 $('deliveryReference').open=false;
 $('versionLink').href='/r/'+encodeURIComponent(documentId)+'/'+revision;
 $('issuedDigest').value=digest;
 $('issuedDigest').closest('details').open=false;
 $('issuedDigestStatus').textContent='';
 if($('versionHistory').hidden)$('registrationHeading').textContent='Dorëzimi i dokumentit';
 $('registrationDelivery').hidden=false;
}
$('deliveryReference').addEventListener('toggle',()=>{
 if(!$('deliveryReference').open)return;
 const code=qrcode(0,'M');
 code.addData($('versionLink').href);
 code.make();
 const cells=code.getModuleCount(), padding=4, scale=4;
 const canvas=$('versionQr');
 canvas.width=canvas.height=(cells+padding*2)*scale;
 const graphic=canvas.getContext('2d');
 if(!graphic)return;
 graphic.fillStyle='#fff';
 graphic.fillRect(0,0,canvas.width,canvas.height);
 graphic.fillStyle='#000';
 for(let row=0;row<cells;row++){
  for(let column=0;column<cells;column++){
   if(code.isDark(row,column))graphic.fillRect((column+padding)*scale,(row+padding)*scale,scale,scale);
  }
 }
});
async function openVersionHistory(){
 const {documentId,title}=registrationTarget;
 const load=++registrationLoad;
 $('registrationForm').hidden=true;
 $('versionHistory').hidden=false;
 $('registrationHeading').textContent='Dëftesat e versioneve';
 $('registrationDelivery').hidden=true;
 $('historyTitle').textContent=title;
 $('historyVersions').replaceChildren();
 $('historyAddVersion').hidden=true;
 $('historyContext').textContent='';
 $('historyStatus').textContent='Po ngarkohen versionet…';
 try{
  const data=await api('/api/documents/'+encodeURIComponent(documentId));
  if(load!==registrationLoad||!registration.open)return;
  const latest=data.versions[0];
  const versions=$('historyVersions');
  if(latest){
   registrationTarget.revision=latest.revision;
   $('historyContext').textContent=`Versioni më i fundit · v${latest.revision}`;
   $('historyAddVersion').hidden=requiresReconciliation||latest.status!=='confirmed';
  }
  let first;
  for(const item of data.versions){
   const row=node('li');
   const label=`v${item.revision} · ${item.filename}`;
   if(item.status==='confirmed'&&item.export){
    const select=button(label,()=>{
     for(const option of versions.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===select));
     showDelivery(documentId,item.revision,item.export.receiptDigest,`Versioni i konfirmuar · v${item.revision}`,item.filename);
    },'ghost history-version');
    select.setAttribute('aria-pressed','false');
    row.append(select);
    first??=select;
   }else row.append(node('p',`${label} · ${versionStatus[item.status]??'Pa konfirmim'}`,'small muted'));
   versions.append(row);
  }
  $('historyStatus').textContent=first?'':'Ky dokument ende nuk ka version të konfirmuar.';
  first?.click();
  first?.focus();
 }catch(error){
  if(load===registrationLoad&&registration.open)$('historyStatus').textContent=errorText(error);
 }
}
$('registrationFile').addEventListener('change',updateRegistrationFile);
$('registrationForm').addEventListener('input',()=>{registrationKey=crypto.randomUUID();});
$('registrationForm').addEventListener('submit',async event=>{
 event.preventDefault();
 if(registrationBusy||$('submitRegistration').disabled)return;
 const file=$('registrationFile').files[0];
 if(!file||file.size<1||file.size>fileLimit){
  $('registrationError').textContent='Zgjidh një skedar nga 1 bajt deri në 25 MiB.';
  return;
 }
 const {project,documentId,revision}=registrationTarget;
 const query=new URLSearchParams({filename:file.name});
 let path='/api/projects/'+encodeURIComponent(project)+'/documents';
 if(!documentId)query.set('title',$('registrationTitle').value.trim());
 else{
  path='/api/documents/'+encodeURIComponent(documentId)+'/versions';
  query.set('expectedRevision',String(revision));
 }
 registrationBusy=true;
 const active=state.session;
 const key=registrationKey;
 storeAttempt(project,key);
 $('registrationFields').disabled=true;
 $('closeRegistration').disabled=true;
 $('submitRegistration').textContent='Po regjistrohet…';
 $('registrationError').textContent='';
 try{
  const result=await api(path+'?'+query,{method:'POST',
   headers:{'content-type':'application/octet-stream','idempotency-key':key},body:file});
  if(active!==state.session)return;
  if(result.status!=='confirmed'||!result.export){
   showRegistrationRecovery({project,key,revision:result.revision,documentId:result.documentId});
   return;
  }
  storeAttempt(project);
  $('registrationForm').hidden=true;
  showDelivery(result.documentId,result.revision,result.export.receiptDigest,`Versioni v${result.revision} u regjistrua.`,file.name);
  $('registrationStatus').focus();
 }catch(error){
  if(active!==state.session)return;
  if(error.fromServer&&['unsupported_file_type','file_format_mismatch','invalid_filename','invalid_title','body_too_large',
      'file_too_large','empty_file','storage_quota_reached','document_limit_reached','version_limit_reached',
      'revision_conflict','forbidden','reconciliation_required','wrong_network','rpc_failure','request_timeout',
      'network_unavailable','registry_unavailable','server_busy'].includes(error.code)){
   storeAttempt(project);
   $('registrationError').textContent='Regjistrimi nuk u krye. '+errorText(error);
  }else showRegistrationRecovery({project,key});
 }finally{
  registrationBusy=false;
  $('registrationFields').disabled=false;
  $('closeRegistration').disabled=false;
  $('submitRegistration').textContent='Regjistro dokumentin';
  if($('documentProject').value===project)void loadOperatorDocuments();
 }
});
$('copyIssuedDigest').addEventListener('click',async()=>{
 try{
  await navigator.clipboard.writeText($('issuedDigest').value);
  $('issuedDigestStatus').textContent='Kodi u kopjua.';
 }catch{
  $('issuedDigest').closest('details').open=true;
  $('issuedDigest').focus();
  $('issuedDigest').select();
  $('issuedDigestStatus').textContent='Gjurma është përzgjedhur. Kopjoje me tastierë.';
 }
});
function fact(label,value){const item=node('div',undefined,'fact');item.append(node('dt',label),node('dd',String(value)));return item;}
function proofDetails(facts){const item=node('details',undefined,'proof-details');item.append(node('summary','Detajet e provës'),facts);return item;}
function renderResult(r,reference,fileName){
 const result=$('verificationResult'), version='v'+reference.revision;
 const labels={
  verified:['Përputhet',`Kopja që kontrollove është e njëjtë me raportin e regjistruar si ${version}.`,'good','✓'],
  mismatch:['Nuk përputhet',`Kopja që kontrollove ndryshon nga raporti i regjistruar si ${version}. Kontrollo që ke zgjedhur skedarin e duhur.`,'bad','×'],
  unavailable:['Nuk mund të verifikohet','Shërbimi i verifikimit nuk u përgjigj siç pritej. Provo përsëri.','wait','!'],
 };
 const [title,message,color,symbol]=labels[r.status];
 result.className=`panel result ${color}`;
 const facts=node('dl',undefined,'facts');
 facts.append(fact('Rezultati teknik',r.code));
 facts.append(fact('ID e dokumentit',reference.documentId));
 if(r.proof&&r.environment!=='demo')facts.append(fact('Referenca TAR',r.proof.tarId),fact('SHA-256 i manifestit',r.proof.checksum),fact('Blloku i lexuar',r.proof.blockNumber),fact('Hash i bllokut',r.proof.blockHash));
 const another=button('Kontrollo një kopje tjetër',()=>$('candidateInput').click());
 const actions=node('div',undefined,'detail-actions');
 if(r.status==='unavailable')actions.append(button('Provo përsëri',()=>$('verifyForm').requestSubmit(),'primary'));
 actions.append(another);
 actions.append(button('Ndrysho dëftesën',changeVerificationReference,'quiet'));
 const summary=node('div',undefined,'result-summary');
 const mark=node('span',symbol,'status-symbol');
 mark.setAttribute('aria-hidden','true');
 const verdict=node('div');
 verdict.append(node('h2',title),node('p',message));
 summary.append(mark,verdict);
 const context=node('dl',undefined,'result-context');
 for(const [label,value] of [['Skedari i kontrolluar',fileName],['Versioni në dëftesë',`${version} · ${reference.title}`]]){
  const field=node('div');
  field.append(node('dt',label),node('dd',value));
  context.append(field);
 }
 result.replaceChildren(summary,context,actions,proofDetails(facts));
 if(r.environment==='demo')result.append(node('p','Rezultat në simulator lokal.','small muted'));
 $('verifyForm').hidden=true;
 result.hidden=false;
 if(!$('workspace').hidden&&!$('verificationWorkspace').hidden){
  result.focus({preventScroll:true});
  result.scrollIntoView({block:'nearest'});
 }
}
$('togglePassword').addEventListener('click',()=>{
 const show=$('password').type==='password';
 $('password').type=show?'text':'password';
 $('togglePassword').textContent=show?'Fshih':'Shfaq';
});

const sampleForm=$('shembull');
const sampleResult=$('sampleResult');
const samplePaths={
 original:'/examples/raporti-v1.pdf',
 changed:'/examples/raporti-ndryshuar.pdf',
 updated:'/examples/raporti-v2.pdf',
};
// File digest from the retained v1 receipt in evidence/ux-iteration/blockjump-final/live/.
const sampleReferenceHash='4d1449e4c31a43835a679c94b526189f50183e7a6dffbdc7e8cbbe1102c734ed';
const sampleButton=sampleForm.querySelector('button[type="submit"]');
let sampleRequest;
sampleForm.addEventListener('change',()=>{
 sampleRequest?.abort();
 sampleButton.disabled=false;
 sampleResult.hidden=true;
 sampleResult.replaceChildren();
 $('sampleDownload').href=samplePaths[new FormData(sampleForm).get('copy')];
});
sampleForm.addEventListener('submit',async event=>{
 event.preventDefault();
 const selection=new FormData(sampleForm).get('copy');
 const request=new AbortController();
 sampleRequest=request;
 sampleButton.disabled=true;
 sampleResult.dataset.status='pending';
 sampleResult.hidden=false;
 sampleResult.textContent='Po kontrollohet kopja…';
 try{
  const response=await fetch(samplePaths[selection],{credentials:'omit',redirect:'error',signal:request.signal});
  if(!response.ok||response.headers.get('content-type')!=='application/pdf')throw new Error('sample_unavailable');
  const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
  if(request.signal.aborted)return;
  const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const matches=hash===sampleReferenceHash;
  sampleResult.dataset.status=matches?'match':'mismatch';
  const title=matches?'Përputhet':'Nuk përputhet';
  let description='Skedari përputhet me v1. Dëftesa mbetet e përdorshme edhe pasi publikohet v2.';
  if(!matches)description=selection==='updated'
   ?'V2 është një version tjetër. Dëftesa v1 vazhdon të kontrollojë vetëm raportin v1.'
   :'Skedari ndryshon nga v1, edhe pse të dyja kopjet quhen raporti.pdf.';
  sampleResult.replaceChildren(node('strong',title),node('span',description));
 }catch{
  if(request.signal.aborted)return;
  sampleResult.dataset.status='unavailable';
  sampleResult.replaceChildren(node('strong','Nuk mund të kontrollohet'),node('span','Kopja nuk u lexua. Provo përsëri.'));
 }finally{
  if(sampleRequest===request)sampleButton.disabled=false;
 }
});

$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const submit=e.submitter;
 submit.disabled=true;
 $('loginError').textContent='';
 try{
  await api('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:$('email').value,password:$('password').value})});
  $('password').value='';
  $('password').type='password';
  $('togglePassword').textContent='Shfaq';
  await session();
  $('globalMessage').hidden=true;
  $('workspaceHeading').focus();
 }catch(err){$('loginError').textContent=errorText(err);}
 finally{submit.disabled=false;}
});
$('logout').addEventListener('click',async()=>{try{await api('/api/logout',{method:'POST'});clearVerification();$('globalMessage').hidden=true;await session();}catch(e){notify(errorText(e),true);}});

$('receiptInput').addEventListener('change',checkReference);
$('trustedDigest').addEventListener('input',checkReference);
$('trustedDigest').addEventListener('blur',()=>{
 const pin=$('trustedDigest').value.trim().toLowerCase();
 if($('receiptInput').files.length&&pin&&!confirmCode.test(pin))showCodeFormatError();
});
$('retryReceipt').addEventListener('click',checkReference);
$('candidateInput').addEventListener('change',()=>{
 const choosingAnother=!$('verificationResult').hidden;
 resetResult();
 if(choosingAnother)$('verifyButton').focus();
});
$('verifyForm').addEventListener('submit',async event=>{
 event.preventDefault();
 if($('verifyButton').disabled)return;
 const reference=state.reference,candidate=$('candidateInput').files[0];
 if(candidate.size<1||candidate.size>fileLimit){
  $('verifyError').textContent='Dokumenti duhet të ketë nga 1 bajt deri në 25 MiB.';return;
 }
 state.verifying=true;
 resetResult();
 const request=state.request;
 try{
  const bytes=new Uint8Array(await reference.file.arrayBuffer());
  if(request!==state.request)return;
  // Preserve the uploaded bytes for the server's strict parser and issued-receipt check.
  const encoded=btoa(String.fromCharCode(...bytes));
  const result=await api('/api/verify'+verificationQuery,{method:'POST',headers:{'content-type':'application/octet-stream','x-chainlogic-receipt':encoded,'x-chainlogic-receipt-digest':reference.pin},body:candidate});
  if(request!==state.request)return;
  if(result.code==='receipt_changed'||result.code==='manifest_not_anchored')throw new Error(errors[result.code]);
  renderResult(result,reference,candidate.name);
 }catch(error){
  if(request===state.request){
   if(error.code==='network_unavailable')renderResult({status:'unavailable',code:error.code},reference,candidate.name);
   else $('verifyError').textContent=errorText(error);
  }
 }finally{
  state.verifying=false;
  updateVerification();
 }
});
updateVerification();
void session().catch(e=>{notify(errorText(e),true);$('guestNavigation').hidden=false;$('loginView').hidden=false;});
