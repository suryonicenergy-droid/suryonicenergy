
(function(){
 const $=id=>document.getElementById(id);
 const client=window.supabase.createClient(
  window.SURYONIC_SUPABASE_URL,
  window.SURYONIC_SUPABASE_ANON_KEY
 );

 let rows=[];
 let reviews=[];

 const msg=(id,text,cls='')=>{
  const el=$(id);
  if(!el)return;
  el.textContent=text;
  el.className=cls;
 };

 function showDashboard(user){
  $('loginPanel').classList.add('admin-hidden');
  $('dashboardPanel').classList.remove('admin-hidden');
  $('adminWelcome').textContent='Signed in as '+user.email;
 }

 function showLogin(){
  $('dashboardPanel').classList.add('admin-hidden');
  $('loginPanel').classList.remove('admin-hidden');
 }

 function esc(v){
  return String(v??'').replace(/[&<>"']/g,c=>({
   '&':'&amp;','<':'&lt;','>':'&gt;',
   '"':'&quot;',"'":'&#39;'
  }[c]));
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
  msg('dashboardMessage',rows.length+' enquiry record(s) loaded.','admin-ok');
 }

 function updateCounts(){
  $('totalCount').textContent=rows.length;
  $('newCount').textContent=rows.filter(x=>x.status==='new').length;
  $('contactedCount').textContent=rows.filter(x=>x.status==='contacted').length;
  $('installedCount').textContent=rows.filter(x=>x.status==='installed').length;
 }

 function renderRows(){
  const q=$('searchEnquiries').value.trim().toLowerCase();

  const filtered=rows.filter(r=>
   [r.name,r.mobile,r.city,r.email].some(v=>
    String(v||'').toLowerCase().includes(q)
   )
  );

  $('enquiryRows').innerHTML=filtered.length
   ?filtered.map(r=>`
    <tr>
     <td>
      <strong>${esc(r.name)}</strong><br>
      <small>${esc(new Date(r.created_at).toLocaleString())}</small>
     </td>
     <td>
      <a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>
      ${r.email?'<br><a href="mailto:'+esc(r.email)+'">'+esc(r.email)+'</a>':''}
      <br>${esc(r.city||'')}
     </td>
     <td>
      ${esc(r.service||'Not specified')}<br>
      ${r.system_size_kw?esc(r.system_size_kw)+' kW':''}
     </td>
     <td>${esc(r.message)}</td>
     <td>
      <select class="field status-select" data-id="${esc(r.id)}">
       <option value="new" ${r.status==='new'?'selected':''}>New</option>
       <option value="contacted" ${r.status==='contacted'?'selected':''}>Contacted</option>
       <option value="installed" ${r.status==='installed'?'selected':''}>Installed</option>
       <option value="cancelled" ${r.status==='cancelled'?'selected':''}>Cancelled</option>
      </select>
      <textarea class="field notes-field" data-id="${esc(r.id)}" rows="2" placeholder="Private admin notes">${esc(r.admin_notes||'')}</textarea>
     </td>
     <td>
      <button class="btn save-row" data-id="${esc(r.id)}" type="button">Save</button>
      <button class="btn delete-row" data-id="${esc(r.id)}" type="button">Delete</button>
     </td>
    </tr>
   `).join('')
   :'<tr><td colspan="6">No enquiries found.</td></tr>';

  document.querySelectorAll('.save-row').forEach(b=>
   b.addEventListener('click',()=>saveRow(b.dataset.id))
  );

  document.querySelectorAll('.delete-row').forEach(b=>
   b.addEventListener('click',()=>deleteRow(b.dataset.id))
  );
 }

 async function saveRow(id){
  const status=document.querySelector('.status-select[data-id="'+CSS.escape(id)+'"]').value;
  const notes=document.querySelector('.notes-field[data-id="'+CSS.escape(id)+'"]').value;

  const {error}=await client
   .from('customer_enquiries')
   .update({status,admin_notes:notes})
   .eq('id',id);

  if(error){
   msg('dashboardMessage','Could not save: '+error.message,'admin-error');
   return;
  }

  const item=rows.find(x=>x.id===id);
  if(item){
   item.status=status;
   item.admin_notes=notes;
  }

  updateCounts();
  msg('dashboardMessage','Customer record updated.','admin-ok');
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

 verifyAdmin();
})();
