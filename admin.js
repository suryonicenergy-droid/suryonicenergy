
(function(){
 const $=id=>document.getElementById(id);

 const client=window.supabase.createClient(
  window.SURYONIC_SUPABASE_URL,
  window.SURYONIC_SUPABASE_ANON_KEY
 );

 let rows=[];
 let reviews=[];

 const statuses=[
  ['new','New'],
  ['contacted','Contacted'],
  ['interested','Interested'],
  ['converted','Converted'],
  ['installed','Installed'],
  ['cancelled','Cancelled']
 ];

 const msg=(id,text,cls='')=>{
  const el=$(id);
  if(!el)return;
  el.textContent=text;
  el.className='small '+cls;
 };

 const money=value=>'₹'+Number(value||0).toLocaleString('en-IN',{
  maximumFractionDigits:2
 });

 function esc(v){
  return String(v??'').replace(/[&<>"']/g,c=>({
   '&':'&amp;','<':'&lt;','>':'&gt;',
   '"':'&quot;',"'":'&#39;'
  }[c]));
 }

 function showDashboard(user){
  $('loginPanel').classList.add('admin-hidden');
  $('dashboardPanel').classList.remove('admin-hidden');
  $('adminWelcome').textContent='Signed in as '+user.email;
 }

 function showLogin(){
  $('dashboardPanel').classList.add('admin-hidden');
  $('loginPanel').classList.remove('admin-hidden');
 }

 async function verifyAdmin(){
  const {data:{user},error}=await client.auth.getUser();

  if(error||!user){
   showLogin();
   return;
  }

  const {data:isAdmin,error:rpcError}=await client.rpc('is_suryonic_admin');

  if(rpcError||!isAdmin){
   await client.auth.signOut();
   showLogin();
   msg('loginMessage','This account is not authorized as a SURYONIC ENERGY admin.','admin-error');
   return;
  }

  showDashboard(user);
  await loadEnquiries();
  await loadReviews();
 }

 async function loadEnquiries(){
  msg('dashboardMessage','Loading enquiries…');

  const {data,error}=await client
   .from('customer_enquiries')
   .select('*')
   .order('created_at',{ascending:false})
   .limit(500);

  if(error){
   msg('dashboardMessage','Could not load enquiries: '+error.message,'admin-error');
   return;
  }

  rows=data||[];
  renderRows();
  updateCounts();
  updateDateReport();

  msg('dashboardMessage',rows.length+' enquiry record(s) loaded.','admin-ok');
 }

 function updateCounts(){
  $('totalCount').textContent=rows.length;
  $('newCount').textContent=rows.filter(x=>x.status==='new').length;
  $('contactedCount').textContent=rows.filter(x=>x.status==='contacted').length;
  $('interestedCount').textContent=rows.filter(x=>x.status==='interested').length;
  $('convertedCount').textContent=rows.filter(x=>x.status==='converted').length;
  $('installedCount').textContent=rows.filter(x=>x.status==='installed').length;

  const revenue=rows
   .filter(x=>['converted','installed'].includes(x.status))
   .reduce((sum,x)=>sum+Number(x.deal_amount||0),0);

  $('revenueCount').textContent=money(revenue);
 }

 function localDate(value){
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const day=String(d.getDate()).padStart(2,'0');
  return y+'-'+m+'-'+day;
 }

 function updateDateReport(){
  const date=$('reportDate').value;

  if(!date){
   $('dateReport').textContent='Select a date.';
   return;
  }

  const selected=rows.filter(r=>localDate(r.created_at)===date);
  const confirmed=selected
   .filter(r=>['converted','installed'].includes(r.status))
   .reduce((sum,r)=>sum+Number(r.deal_amount||0),0);

  $('dateReport').textContent=
   selected.length+' enquiries | Confirmed deal value: '+money(confirmed);
 }

 function whatsappLink(mobile){
  let digits=String(mobile||'').replace(/\D/g,'');

  if(digits.length===10)digits='91'+digits;

  if(digits.length<11||digits.length>15)return '';

  return 'https://wa.me/'+digits;
 }

 function renderRows(){
  const q=$('searchEnquiries').value.trim().toLowerCase();

  const filtered=rows.filter(r=>
   [r.name,r.mobile,r.city,r.email].some(v=>
    String(v||'').toLowerCase().includes(q)
   )
  );

  $('enquiryRows').innerHTML=filtered.length
   ?filtered.map(r=>{
    const wa=whatsappLink(r.mobile);

    return `
    <tr>
     <td>
      <strong>${esc(r.name)}</strong><br>
      <small>${esc(new Date(r.created_at).toLocaleString())}</small>
     </td>
     <td>
      <a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>
      ${r.email?'<br><a href="mailto:'+esc(r.email)+'">'+esc(r.email)+'</a>':''}
      <br>${esc(r.city||'')}
      ${wa?'<br><a class="wa-btn" href="'+esc(wa)+'" target="_blank" rel="noopener">WhatsApp</a>':''}
     </td>
     <td>
      ${esc(r.service||'Not specified')}<br>
      ${r.system_size_kw?esc(r.system_size_kw)+' kW':''}
     </td>
     <td>${esc(r.message)}</td>
     <td>
      <select class="field status-select" data-id="${esc(r.id)}">
       ${statuses.map(([value,label])=>
        `<option value="${value}" ${r.status===value?'selected':''}>${label}</option>`
       ).join('')}
      </select>
      <textarea class="field notes-field" data-id="${esc(r.id)}" rows="2" placeholder="Private admin notes">${esc(r.admin_notes||'')}</textarea>
     </td>
     <td>
      <label class="small">Deal amount (₹)</label>
      <input class="field amount-field" type="number" min="0" step="0.01"
       data-id="${esc(r.id)}" value="${esc(r.deal_amount??0)}">
      <br>
      <button class="btn save-row" data-id="${esc(r.id)}" type="button">Save</button>
      <button class="btn delete-row" data-id="${esc(r.id)}" type="button">Delete</button>
     </td>
    </tr>`;
   }).join('')
   :'<tr><td colspan="6">No enquiries found.</td></tr>';

  document.querySelectorAll('.save-row').forEach(b=>
   b.addEventListener('click',()=>saveRow(b.dataset.id))
  );

  document.querySelectorAll('.delete-row').forEach(b=>
   b.addEventListener('click',()=>deleteRow(b.dataset.id))
  );
 }

 async function saveRow(id){
  const statusField=document.querySelector('.status-select[data-id="'+CSS.escape(id)+'"]');
  const notesField=document.querySelector('.notes-field[data-id="'+CSS.escape(id)+'"]');
  const amountField=document.querySelector('.amount-field[data-id="'+CSS.escape(id)+'"]');

  if(!statusField||!notesField||!amountField)return;

  const status=statusField.value;
  const notes=notesField.value;
  const amount=Number(amountField.value);

  if(!Number.isFinite(amount)||amount<0){
   msg('dashboardMessage','Please enter a valid deal amount.','admin-error');
   return;
  }

  msg('dashboardMessage','Saving customer record…');

  const {error}=await client
   .from('customer_enquiries')
   .update({
    status:status,
    admin_notes:notes,
    deal_amount:amount,
    updated_at:new Date().toISOString()
   })
   .eq('id',id);

  if(error){
   msg('dashboardMessage','Could not save: '+error.message,'admin-error');
   return;
  }

  const item=rows.find(x=>x.id===id);

  if(item){
   item.status=status;
   item.admin_notes=notes;
   item.deal_amount=amount;
  }

  updateCounts();
  updateDateReport();

  msg('dashboardMessage','Customer record updated successfully.','admin-ok');
 }

 async function deleteRow(id){
  const item=rows.find(x=>x.id===id);
  if(!item)return;

  if(!confirm('Are you sure you want to permanently delete this enquiry?'))return;

  msg('dashboardMessage','Deleting enquiry…');

  const {data,error}=await client
   .from('customer_enquiries')
   .delete()
   .eq('id',id)
   .select('id');

  if(error){
   msg('dashboardMessage','Could not delete: '+error.message,'admin-error');
   return;
  }

  if(!data||data.length===0){
   msg('dashboardMessage','Delete was not confirmed by the database.','admin-error');
   return;
  }

  rows=rows.filter(x=>x.id!==id);
  renderRows();
  updateCounts();
  updateDateReport();

  msg('dashboardMessage','Enquiry deleted successfully.','admin-ok');
 }

 // CUSTOMER REVIEWS

 async function loadReviews(){
  msg('reviewMessage','Loading customer reviews…');

  const {data,error}=await client
   .from('customer_reviews')
   .select('*')
   .order('created_at',{ascending:false})
   .limit(200);

  if(error){
   $('reviewRows').innerHTML='<tr><td colspan="5">Could not load reviews.</td></tr>';
   msg('reviewMessage','Review error: '+error.message,'admin-error');
   return;
  }

  reviews=data||[];
  renderReviews();

  const pending=reviews.filter(r=>r.status==='pending').length;
  msg('reviewMessage',reviews.length+' review(s) loaded. Pending: '+pending,'admin-ok');
 }

 function renderReviews(){
  $('reviewRows').innerHTML=reviews.length
   ?reviews.map(r=>`
    <tr>
     <td>
      <strong>${esc(r.name)}</strong><br>
      <small>${esc(r.location)}</small><br>
      <small>${esc(new Date(r.created_at).toLocaleString())}</small>
     </td>
     <td>${'★'.repeat(Number(r.rating)||0)}${'☆'.repeat(5-(Number(r.rating)||0))}</td>
     <td>${esc(r.review_text)}</td>
     <td>
      ${r.photo
       ?`<a href="${esc(r.photo)}" target="_blank" rel="noopener">View photo</a>`
       :'No photo'}
     </td>
     <td>
      ${r.status==='approved'
       ?'<span class="admin-ok">Approved</span>'
       :`<button class="btn approve-review" data-id="${esc(r.id)}" type="button">Approve</button>`}
     </td>
    </tr>
   `).join('')
   :'<tr><td colspan="5">No customer reviews yet.</td></tr>';

  document.querySelectorAll('.approve-review').forEach(b=>
   b.addEventListener('click',()=>approveReview(b.dataset.id))
  );
 }

 async function approveReview(id){
  if(!confirm('Approve this customer review and show it publicly?'))return;

  msg('reviewMessage','Approving review…');

  const {data,error}=await client
   .from('customer_reviews')
   .update({status:'approved'})
   .eq('id',id)
   .select('id');

  if(error){
   msg('reviewMessage','Could not approve: '+error.message,'admin-error');
   return;
  }

  if(!data||data.length===0){
   msg('reviewMessage','Approval was not confirmed by the database.','admin-error');
   return;
  }

  msg('reviewMessage','Review approved successfully.','admin-ok');
  await loadReviews();
 }

 $('adminLoginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  $('loginButton').disabled=true;
  msg('loginMessage','Signing in…');

  const {error}=await client.auth.signInWithPassword({
   email:$('adminEmail').value.trim(),
   password:$('adminPassword').value
  });

  $('loginButton').disabled=false;

  if(error){
   msg('loginMessage',error.message,'admin-error');
   return;
  }

  await verifyAdmin();
 });

 $('logoutButton').addEventListener('click',async()=>{
  await client.auth.signOut();
  showLogin();
 });

 $('refreshButton').addEventListener('click',async()=>{
  await loadEnquiries();
  await loadReviews();
 });

 $('searchEnquiries').addEventListener('input',renderRows);
 $('reportDate').addEventListener('change',updateDateReport);

 verifyAdmin();
})();
