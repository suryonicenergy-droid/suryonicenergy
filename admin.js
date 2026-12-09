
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
 const stages=['Enquiry','Site Visit Pending','Site Visit Done','Quotation Sent','Customer Approved','Installation Scheduled','Installation Done','Net Metering','Completed'];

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
  await loadExpenses();
  await loadReviews();
  await loadQuotationHistory();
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
  renderQuoteCustomers();
  renderRows();
  updateCounts();
  updateDateReport();
  renderFollowups();
  renderBusinessSummary();
  renderMonthlySalesReport();
  renderFinanceSummary();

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
  const advances=rows.reduce((s,r)=>s+Number(r.advance_payment||0),0);
  const outstanding=rows.reduce((s,r)=>s+Math.max(0,Number(r.deal_amount||0)-Number(r.advance_payment||0)),0);
  const paid=rows.filter(r=>r.payment_status==='paid').length;
  if($('advanceTotal'))$('advanceTotal').textContent=money(advances);
  if($('outstandingTotal'))$('outstandingTotal').textContent=money(outstanding);
  if($('paidCount'))$('paidCount').textContent=paid;
 }

 function localDate(value){
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const day=String(d.getDate()).padStart(2,'0');
  return y+'-'+m+'-'+day;
 }

 function renderBusinessSummary(){
  const today=localDate(new Date());
  const now=new Date();
  const monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const todayEnquiries=rows.filter(r=>localDate(r.created_at)===today).length;
  const todayFollowups=rows.filter(r=>r.follow_up_date===today).length;
  const monthDeals=rows.filter(r=>
   String(r.created_at||'').slice(0,7)===monthKey &&
   ['converted','installed'].includes(r.status)
  ).reduce((sum,r)=>sum+Number(r.deal_amount||0),0);
  const totalRevenue=rows.filter(r=>['converted','installed'].includes(r.status))
   .reduce((sum,r)=>sum+Number(r.deal_amount||0),0);
  $('todayEnquiryCount').textContent=todayEnquiries;
  $('todayFollowupCount').textContent=todayFollowups;
  $('monthDealValue').textContent=money(monthDeals);
  $('allTimeRevenue').textContent=money(totalRevenue);
 }

 function renderMonthlySalesReport(){
  const target=$('monthlySalesRows');
  if(!target)return;
  const now=new Date();
  const months=[];
  for(let offset=11;offset>=0;offset--){
   const d=new Date(now.getFullYear(),now.getMonth()-offset,1);
   const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
   const monthRows=rows.filter(r=>String(r.created_at||'').slice(0,7)===key);
   const converted=monthRows.filter(r=>r.status==='converted').length;
   const installed=monthRows.filter(r=>r.status==='installed').length;
   const dealValue=monthRows.filter(r=>['converted','installed'].includes(r.status))
    .reduce((sum,r)=>sum+Number(r.deal_amount||0),0);
   months.push({label:d.toLocaleDateString('en-IN',{month:'short',year:'numeric'}),count:monthRows.length,converted,installed,dealValue});
  }
  target.innerHTML=months.map(m=>'<tr><td><strong>'+esc(m.label)+'</strong></td>'+
   '<td>'+m.count+'</td><td>'+m.converted+'</td><td>'+m.installed+'</td>'+
   '<td><strong>'+money(m.dealValue)+'</strong></td></tr>').join('');
 }

 function renderFollowups(){
  const target=$('followupRows');
  if(!target)return;
  const today=localDate(new Date());
  const end=new Date();end.setDate(end.getDate()+7);
  const endDate=localDate(end);
  const due=rows.filter(r=>r.follow_up_date&&r.follow_up_date<=endDate)
   .sort((a,b)=>String(a.follow_up_date).localeCompare(String(b.follow_up_date)));
  const overdue=due.filter(r=>r.follow_up_date<today).length;
  const todayCount=due.filter(r=>r.follow_up_date===today).length;
  const upcoming=due.filter(r=>r.follow_up_date>today).length;
  $('followupSummary').textContent=due.length
   ? overdue+' overdue | '+todayCount+' due today | '+upcoming+' upcoming (next 7 days)'
   :'No overdue or upcoming follow-ups in the next 7 days.';
  target.innerHTML=due.length?due.map(r=>{
   const label=r.follow_up_date<today?'OVERDUE':r.follow_up_date===today?'TODAY':'UPCOMING';
   const wa=whatsappLink(r.mobile);
   return '<tr><td><strong>'+esc(r.follow_up_date)+'</strong><br><small>'+label+'</small></td>'+
    '<td>'+esc(r.name||'Customer')+'</td>'+
    '<td><a href="tel:'+esc(r.mobile)+'">'+esc(r.mobile||'')+'</a>'+
    (wa?'<br><a class="wa-btn" href="'+esc(wa)+'" target="_blank" rel="noopener">WhatsApp</a>':'')+'</td>'+
    '<td>'+esc(r.installation_stage||'Enquiry')+'</td>'+
    '<td>'+esc(r.admin_notes||'—')+'</td></tr>';
  }).join(''):'<tr><td colspan="5">No follow-ups due in this period.</td></tr>';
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
      <label class="small">Enquiry status</label>
      <select class="field status-select crm-field" data-id="${esc(r.id)}">
       ${statuses.map(([value,label])=>`<option value="${value}" ${r.status===value?'selected':''}>${label}</option>`).join('')}
      </select>
      <label class="small">Installation progress</label>
      <select class="field stage-select crm-field" data-id="${esc(r.id)}">
       ${stages.map(stage=>`<option value="${esc(stage)}" ${(r.installation_stage||'Enquiry')===stage?'selected':''}>${esc(stage)}</option>`).join('')}
      </select>
      <label class="small">Next follow-up</label>
      <input class="field followup-field crm-field" type="date" data-id="${esc(r.id)}" value="${esc(r.follow_up_date||'')}">
      <label class="small">Planned installation date</label>
      <input class="field install-date-field crm-field" type="date" data-id="${esc(r.id)}" value="${esc(r.installation_date||'')}">
      <label class="small">Installation completed date</label>
      <input class="field install-done-field crm-field" type="date" data-id="${esc(r.id)}" value="${esc(r.installation_completed_date||'')}">
      <label class="small">Private notes / conversation log</label>
      <textarea class="field notes-field crm-field" data-id="${esc(r.id)}" rows="3" placeholder="Call details, site visit, customer response…">${esc(r.admin_notes||'')}</textarea>
     </td>
     <td>
      <label class="small">Deal amount (₹)</label>
      <input class="field amount-field" type="number" min="0" step="0.01"
       data-id="${esc(r.id)}" value="${esc(r.deal_amount??0)}">
      <br>
      <label class="small">Advance payment received (₹)</label>
      <input class="field advance-field" type="number" min="0" step="0.01" data-id="${esc(r.id)}" value="${esc(r.advance_payment??0)}">
      <small class="small">Balance due: <strong>${money(Math.max(0,Number(r.deal_amount||0)-Number(r.advance_payment||0)))}</strong></small><br>
      <small class="small">Payment status: <strong>${Number(r.advance_payment||0)>=Number(r.deal_amount||0)&&Number(r.deal_amount||0)>0?'Paid':Number(r.advance_payment||0)>0?'Partial':'Pending'}</strong></small><br>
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
  const stageField=document.querySelector('.stage-select[data-id="'+CSS.escape(id)+'"]');
  const followupField=document.querySelector('.followup-field[data-id="'+CSS.escape(id)+'"]');
  const installDateField=document.querySelector('.install-date-field[data-id="'+CSS.escape(id)+'"]');
  const installDoneField=document.querySelector('.install-done-field[data-id="'+CSS.escape(id)+'"]');
  const advanceField=document.querySelector('.advance-field[data-id="'+CSS.escape(id)+'"]');
  if(!statusField||!notesField||!amountField||!stageField||!followupField||!installDateField||!installDoneField||!advanceField)return;
  const status=statusField.value;
  const notes=notesField.value;
  const amount=Number(amountField.value);
  const stage=stageField.value;
  const followup=followupField.value||null;
  const installationDate=installDateField.value||null;
  const installationCompletedDate=installDoneField.value||null;
  const advance=Number(advanceField.value);

  if(!Number.isFinite(amount)||amount<0||!Number.isFinite(advance)||advance<0||advance>amount){
   msg('dashboardMessage','Advance payment must be valid and cannot exceed the deal amount.','admin-error');
   return;
  }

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
    installation_stage:stage,
    follow_up_date:followup,
    installation_date:installationDate,
    installation_completed_date:installationCompletedDate,
    advance_payment:advance,
    payment_status:advance>=amount&&amount>0?'paid':advance>0?'partial':'pending',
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
   item.installation_stage=stage;
   item.follow_up_date=followup;
   item.installation_date=installationDate;
   item.installation_completed_date=installationCompletedDate;
   item.advance_payment=advance;
   item.payment_status=advance>=amount&&amount>0?'paid':advance>0?'partial':'pending';
  }

  updateCounts();
  updateDateReport();
  renderFollowups();
  renderBusinessSummary();
  renderMonthlySalesReport();
  renderFinanceSummary();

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
  renderBusinessSummary();
  renderMonthlySalesReport();
  renderFinanceSummary();

  msg('dashboardMessage','Enquiry deleted successfully.','admin-ok');
 }


 // EXPENSE MANAGEMENT + ESTIMATED PROFIT
 let expenseRows=[];
 async function loadExpenses(){
  const target=$('expenseRows');
  if(!target)return;
  msg('expenseMessage','Loading expenses…');
  const {data,error}=await client.from('business_expenses')
   .select('*').order('expense_date',{ascending:false}).limit(500);
  if(error){
   msg('expenseMessage','Could not load expenses: '+error.message,'admin-error');
   target.innerHTML='<tr><td colspan="5">Could not load expenses.</td></tr>';
   return;
  }
  expenseRows=data||[];
  renderExpenses();
  renderFinanceSummary();
  msg('expenseMessage',expenseRows.length+' expense record(s) loaded.','admin-ok');
 }
 function renderExpenses(){
  const target=$('expenseRows');if(!target)return;
  target.innerHTML=expenseRows.length?expenseRows.map(x=>
   '<tr><td>'+esc(x.expense_date)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.description||'—')+'</td><td><strong>'+money(x.amount)+'</strong></td><td><button class="btn delete-expense" data-id="'+esc(x.id)+'" type="button">Delete</button></td></tr>'
  ).join(''):'<tr><td colspan="5">No expenses recorded yet.</td></tr>';
  target.querySelectorAll('.delete-expense').forEach(b=>b.addEventListener('click',()=>deleteExpense(b.dataset.id)));
 }
 function renderFinanceSummary(){
  if(!$('totalExpenseValue'))return;
  const sales=rows.filter(r=>['converted','installed'].includes(r.status)).reduce((s,r)=>s+Number(r.deal_amount||0),0);
  const expenses=expenseRows.reduce((s,r)=>s+Number(r.amount||0),0);
  const margin=sales-expenses;
  const now=new Date(),key=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const monthSales=rows.filter(r=>String(r.created_at||'').slice(0,7)===key&&['converted','installed'].includes(r.status)).reduce((s,r)=>s+Number(r.deal_amount||0),0);
  const monthExpenses=expenseRows.filter(r=>String(r.expense_date||'').slice(0,7)===key).reduce((s,r)=>s+Number(r.amount||0),0);
  $('financeSalesValue').textContent=money(sales);
  $('totalExpenseValue').textContent=money(expenses);
  $('estimatedProfitValue').textContent=money(margin);
  $('monthExpenseValue').textContent=money(monthExpenses);
  $('monthProfitValue').textContent=money(monthSales-monthExpenses);
 }
 async function saveExpense(){
  const date=$('expenseDate').value||localDate(new Date());
  const category=$('expenseCategory').value;
  const description=$('expenseDescription').value.trim();
  const amount=Number($('expenseAmount').value);
  if(!category||!Number.isFinite(amount)||amount<=0){
   msg('expenseMessage','Please select a category and enter an amount greater than zero.','admin-error');return;
  }
  const button=$('addExpenseButton');button.disabled=true;
  const {error}=await client.from('business_expenses').insert({expense_date:date,category,description:description||null,amount});
  button.disabled=false;
  if(error){msg('expenseMessage','Could not save expense: '+error.message,'admin-error');return;}
  $('expenseDescription').value='';$('expenseAmount').value='';
  await loadExpenses();
  msg('expenseMessage','Expense saved successfully.','admin-ok');
 }
 async function deleteExpense(id){
  if(!confirm('Delete this expense record?'))return;
  const {data,error}=await client.from('business_expenses').delete().eq('id',id).select('id');
  if(error){msg('expenseMessage','Could not delete expense: '+error.message,'admin-error');return;}
  if(!data||!data.length){msg('expenseMessage','Delete was not confirmed by the database.','admin-error');return;}
  expenseRows=expenseRows.filter(x=>x.id!==id);renderExpenses();renderFinanceSummary();
  msg('expenseMessage','Expense deleted.','admin-ok');
 }
 if($('addExpenseButton'))$('addExpenseButton').addEventListener('click',saveExpense);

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
  await loadExpenses();
  await loadReviews();
  await loadQuotationHistory();
 });

 $('searchEnquiries').addEventListener('input',renderRows);
 $('reportDate').addEventListener('change',updateDateReport);


 // QUOTATION SYSTEM
 let lastQuoteBlob=null;
 const quoteEl=id=>document.getElementById(id);
 const quoteMoney=value=>'₹'+Number(value||0).toLocaleString('en-IN',{maximumFractionDigits:0});
 function subsidyForKw(kw){
  const n=Math.floor(Number(kw)||0);
  if(n<1)return {central:0,state:0,total:0};
  const central=Math.min(n,2)*30000+Math.min(Math.max(n-2,0),1)*18000;
  const state=Math.min(n,2)*10000;
  return {central,state,total:Math.min(central+state,98000)};
 }
 function updateQuoteEstimate(){
  const kw=Number(quoteEl('quoteKw').value)||0;
  const price=Number(quoteEl('quotePrice').value)||0;
  const eligible=quoteEl('quoteType').value==='residential';
  const s=eligible?subsidyForKw(kw):{central:0,state:0,total:0};
  quoteEl('quoteSubsidy').textContent=quoteMoney(s.total);
  quoteEl('quoteNet').textContent=quoteMoney(Math.max(0,price-s.total));
  quoteEl('quoteBreakdown').textContent=eligible?'Central subsidy: '+quoteMoney(s.central)+' | Bihar state assistance: '+quoteMoney(s.state)+' (estimated)':'Subsidy not calculated: selected installation type is not eligible for this estimate.';
 }
 function renderQuoteCustomers(){
  const select=quoteEl('quoteCustomer');if(!select)return;
  const current=select.value;
  select.innerHTML='<option value="">Select customer</option>'+rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name||'Customer')+' — '+esc(r.mobile||'')+' — '+esc(r.system_size_kw||'')+' kW</option>').join('');
  if(rows.some(r=>r.id===current))select.value=current;
 }
 function fillQuoteCustomer(){
  const r=rows.find(x=>x.id===quoteEl('quoteCustomer').value);if(!r)return;
  quoteEl('quoteName').value=r.name||'';quoteEl('quoteMobile').value=r.mobile||'';
  quoteEl('quoteCity').value=r.city||'';quoteEl('quoteKw').value=Number(r.system_size_kw)||1;updateQuoteEstimate();
 }
 async function quoteLogoData(){
  try{const response=await fetch('assets/logo.png');if(!response.ok)return null;const blob=await response.blob();
   return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(blob);});
  }catch(e){return null;}
 }
 async function generateQuotation(saveRecord=true){
  const name=quoteEl('quoteName').value.trim(),mobile=quoteEl('quoteMobile').value.trim(),city=quoteEl('quoteCity').value.trim();
  const kw=Number(quoteEl('quoteKw').value),price=Number(quoteEl('quotePrice').value);
  if(!name||!mobile||!Number.isInteger(kw)||kw<1||kw>20||!Number.isFinite(price)||price<=0){msg('quoteMessage','Select a customer and enter a valid whole-number kW size and quotation price.','admin-error');return;}
  if(!window.jspdf?.jsPDF){msg('quoteMessage','PDF library did not load. Refresh and try again.','admin-error');return;}
  const eligible=quoteEl('quoteType').value==='residential',s=eligible?subsidyForKw(kw):{central:0,state:0,total:0},net=Math.max(0,price-s.total);
  const {jsPDF}=window.jspdf,pdf=new jsPDF(),logo=await quoteLogoData();
  if(logo){try{pdf.addImage(logo,'PNG',14,12,28,24);}catch(e){}}
  pdf.setFont('helvetica','bold');pdf.setFontSize(19);pdf.text('SURYONIC ENERGY',48,22);
  pdf.setFont('helvetica','normal');pdf.setFontSize(10);pdf.text('Solar Installation Quotation',48,29);
  pdf.text('Email: suryonicenergy@gmail.com | Phone: +91 8797711255',48,36);
  pdf.setDrawColor(30,110,70);pdf.line(14,43,196,43);
  pdf.setFont('helvetica','bold');pdf.setFontSize(15);pdf.text('CUSTOMER QUOTATION',14,55);
  pdf.setFont('helvetica','normal');pdf.setFontSize(11);
  pdf.text('Date: '+new Date().toLocaleDateString('en-IN'),14,66);pdf.text('Customer: '+name,14,77);
  pdf.text('Mobile: '+mobile,14,85);pdf.text('Location: '+(city||'Not provided'),14,93);pdf.text('Solar system capacity: '+kw+' kW',14,101);
  pdf.setDrawColor(180);pdf.line(14,109,196,109);pdf.setFont('helvetica','bold');
  pdf.text('Quotation price',14,122);pdf.text(quoteMoney(price),190,122,{align:'right'});
  pdf.setFont('helvetica','normal');pdf.text('Estimated Central subsidy',14,134);pdf.text(quoteMoney(s.central),190,134,{align:'right'});
  pdf.text('Estimated Bihar state assistance',14,145);pdf.text(quoteMoney(s.state),190,145,{align:'right'});
  pdf.setDrawColor(180);pdf.line(14,151,196,151);pdf.setFont('helvetica','bold');pdf.setFontSize(12);
  pdf.text('Total estimated subsidy',14,163);pdf.text(quoteMoney(s.total),190,163,{align:'right'});
  pdf.setFontSize(13);pdf.text('Estimated cost after subsidy',14,178);pdf.text(quoteMoney(net),190,178,{align:'right'});
  pdf.setFont('helvetica','normal');pdf.setFontSize(9);
  const note='IMPORTANT: Subsidy shown is an estimate only for eligible Bihar residential CAPEX consumers. Actual eligibility, amount and release are subject to applicable government rules, application, installation, inspection, net-metering and approval. Subsidy is transferred to the customer bank account after approval; it is not an instant installer discount. Customer may need to pay the full quotation amount initially.';
  pdf.text(pdf.splitTextToSize(note,180),14,194);pdf.text('Thank you for choosing SURYONIC ENERGY.',14,225);
  pdf.text('Authorized Signature: ____________________',14,245);
  lastQuoteBlob=pdf.output('blob');
  if(saveRecord){
   const selected=rows.find(x=>x.id===quoteEl('quoteCustomer').value);
   const {error:saveError}=await client.from('customer_quotations').insert({
    enquiry_id:selected?.id||null,customer_name:name,customer_mobile:mobile,customer_city:city,
    system_size_kw:kw,quotation_price:price,customer_type:eligible?'residential':'other',
    central_subsidy:s.central,state_assistance:s.state,total_subsidy:s.total,estimated_net_cost:net
   });
   if(saveError){msg('quoteMessage','PDF created, but quotation record could not be saved: '+saveError.message+' (Run the one-time SQL setup shown in chat.)','admin-error');}
   else{await loadQuotationHistory();msg('quoteMessage','PDF generated and quotation saved successfully.','admin-ok');}
  }
  const fileName='SURYONIC-Quotation-'+name.replace(/[^a-z0-9]/gi,'-')+'.pdf';
  pdf.save(fileName);quoteEl('shareQuoteButton').disabled=false;quoteEl('shareQuoteButton').dataset.filename=fileName;
  if(!saveRecord)msg('quoteMessage','Previous quotation PDF regenerated.','admin-ok');
 }
 async function shareQuotation(){
  if(!lastQuoteBlob){msg('quoteMessage','Generate the PDF first.','admin-error');return;}
  const name=quoteEl('quoteName').value.trim(),mobile=quoteEl('quoteMobile').value.trim().replace(/\D/g,'');
  const city=quoteEl('quoteCity').value.trim()||'Not provided';
  const kw=Number(quoteEl('quoteKw').value)||0;
  const price=Number(quoteEl('quotePrice').value)||0;
  const eligible=quoteEl('quoteType').value==='residential';
  const subsidy=eligible?subsidyForKw(kw):{central:0,state:0,total:0};
  const net=Math.max(0,price-subsidy.total);
  const file=new File([lastQuoteBlob],quoteEl('shareQuoteButton').dataset.filename||'SURYONIC-Quotation.pdf',{type:'application/pdf'});
  const message='Namaste '+name+' ji! 🙏\n\nAapke solar system ke liye SURYONIC ENERGY ki quotation details:\n📍 Location: '+city+'\n☀️ System: '+kw+' kW\n💰 Quotation Price: '+quoteMoney(price)+'\n🏛️ Estimated Subsidy: '+quoteMoney(subsidy.total)+'\n✅ Estimated Cost after Subsidy: '+quoteMoney(net)+'\n\nDetailed quotation PDF is attached.\n\nNote: Subsidy sirf eligible residential consumers ke liye estimate hai. Final amount aur release government approval/rules par depend karega; subsidy customer ke bank account mein milti hai, instant discount nahi hai.\n\nThank you,\nSURYONIC ENERGY\n📞 +91 8797711255';
  if(navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share){
   try{await navigator.share({files:[file],title:'SURYONIC ENERGY Quotation',text:message});msg('quoteMessage','Share menu opened. Select WhatsApp; the quotation PDF and ready message will be shared together.','admin-ok');return;}
   catch(e){if(e.name==='AbortError')return;}
  }
  let phone=mobile;if(phone.length===10)phone='91'+phone;
  window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message.replace('Detailed quotation PDF is attached.','Please attach the downloaded quotation PDF to this message before sending.')),'_blank');
  msg('quoteMessage','WhatsApp message prepared. Attach the downloaded PDF manually, then send.','admin-ok');
 }
 async function loadQuotationHistory(){
  const target=quoteEl('quotationHistoryRows');if(!target)return;
  const {data,error}=await client.from('customer_quotations').select('*').order('created_at',{ascending:false}).limit(200);
  if(error){target.innerHTML='<tr><td colspan="6">Could not load saved quotations. Run the one-time SQL setup in chat.</td></tr>';msg('quotationHistoryMessage','Quotation history: '+error.message,'admin-error');return;}
  renderQuotationHistory(data||[]);
 }
 function renderQuotationHistory(items){
  const target=quoteEl('quotationHistoryRows');if(!target)return;
  target.innerHTML=items.length?items.map(q=>'<tr>'+
   '<td>'+esc(new Date(q.created_at).toLocaleString('en-IN'))+'</td>'+
   '<td><strong>'+esc(q.customer_name)+'</strong><br>'+esc(q.customer_mobile)+'<br>'+esc(q.customer_city||'')+'</td>'+
   '<td>'+esc(q.system_size_kw)+' kW</td><td>'+quoteMoney(q.quotation_price)+'</td><td>'+quoteMoney(q.total_subsidy)+'</td>'+
   '<td><button class="btn outline quote-history-pdf" data-id="'+esc(q.id)+'" type="button">Download PDF</button> <button class="btn quote-history-wa" data-id="'+esc(q.id)+'" type="button">WhatsApp</button></td></tr>'
  ).join(''):'<tr><td colspan="6">No saved quotations yet.</td></tr>';
  msg('quotationHistoryMessage',items.length+' saved quotation(s).','admin-ok');
  target.querySelectorAll('.quote-history-pdf,.quote-history-wa').forEach(btn=>btn.addEventListener('click',async()=>{
   const q=items.find(x=>x.id===btn.dataset.id);if(!q)return;
   quoteEl('quoteName').value=q.customer_name||'';quoteEl('quoteMobile').value=q.customer_mobile||'';quoteEl('quoteCity').value=q.customer_city||'';
   quoteEl('quoteKw').value=q.system_size_kw;quoteEl('quotePrice').value=q.quotation_price;quoteEl('quoteType').value=q.customer_type||'residential';
   updateQuoteEstimate();await generateQuotation(false);
   if(btn.classList.contains('quote-history-wa'))await shareQuotation();
  }));
 }
 if(quoteEl('quoteCustomer')){
  quoteEl('quoteCustomer').addEventListener('change',fillQuoteCustomer);
  quoteEl('quoteKw').addEventListener('input',updateQuoteEstimate);
  quoteEl('quotePrice').addEventListener('input',updateQuoteEstimate);
  quoteEl('quoteType').addEventListener('change',updateQuoteEstimate);
  quoteEl('generateQuoteButton').addEventListener('click',generateQuotation);
  quoteEl('shareQuoteButton').addEventListener('click',shareQuotation);
 }

 verifyAdmin();
})();
