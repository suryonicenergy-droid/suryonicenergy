(function(){
const $=id=>document.getElementById(id);
const client=window.supabase.createClient(window.SURYONIC_SUPABASE_URL,window.SURYONIC_SUPABASE_ANON_KEY);
let customers=[],receipts=[];
const say=(id,text,kind='')=>{const e=$(id);if(e){e.textContent=text;e.className='receipt-message '+(kind==='error'?'receipt-error':kind==='ok'?'receipt-ok':'');}};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function showApp(){ $('loginPanel').hidden=true; $('appPanel').hidden=false; }
function showLogin(){ $('loginPanel').hidden=false; $('appPanel').hidden=true; }
async function verifyAdmin(){
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user){showLogin();return;}
 const {data:ok,error:rpcError}=await client.rpc('is_suryonic_admin');
 if(rpcError||!ok){await client.auth.signOut();showLogin();say('loginMessage','This account is not authorized as a SURYONIC ENERGY admin.','error');return;}
 showApp();$('paymentDate').value=today();await loadCustomers();await loadReceipts();
}
async function loadCustomers(){
 const {data,error}=await client.from('customer_enquiries').select('id,name,mobile,city').order('created_at',{ascending:false}).limit(500);
 if(error){say('formMessage','Could not load customers: '+error.message,'error');return;}
 customers=data||[];
 $('customer').innerHTML='<option value="">Select customer</option>'+customers.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name||'Customer')+' — '+esc(c.mobile||'')+' ('+esc(c.city||'')+')</option>').join('');
}
async function loadReceipts(){
 say('historyMessage','Loading receipts…');
 const {data,error}=await client.from('payment_receipts').select('*').order('payment_date',{ascending:false}).order('created_at',{ascending:false}).limit(500);
 if(error){$('receiptRows').innerHTML='<tr><td colspan="6">Could not load receipts. Run the one-time SQL setup first.</td></tr>';say('historyMessage','Receipt history: '+error.message,'error');return;}
 receipts=data||[];renderReceipts();
}
function renderReceipts(){
 const q=$('searchReceipts').value.trim().toLowerCase();
 const list=receipts.filter(r=>[r.receipt_no,r.customer_name,r.customer_mobile,r.reference_number].some(v=>String(v||'').toLowerCase().includes(q)));
 $('receiptCount').textContent=receipts.length;
 $('receiptTotal').textContent=money(receipts.reduce((s,r)=>s+Number(r.amount||0),0));
 $('receiptRows').innerHTML=list.length?list.map(r=>'<tr><td><strong>'+esc(r.receipt_no)+'</strong></td><td>'+esc(r.payment_date)+'</td><td>'+esc(r.customer_name)+'<br><small>'+esc(r.customer_mobile||'')+'</small></td><td>'+esc(modeLabel(r.payment_mode))+'<br><small>'+esc(r.reference_number||'—')+'</small></td><td><strong>'+money(r.amount)+'</strong></td><td><button class="btn download-receipt" type="button" data-id="'+esc(r.id)+'">Download PDF</button></td></tr>').join(''):'<tr><td colspan="6">No payment receipts found.</td></tr>';
 document.querySelectorAll('.download-receipt').forEach(b=>b.addEventListener('click',()=>{const r=receipts.find(x=>x.id===b.dataset.id);if(r)makePdf(r);}));
 say('historyMessage',receipts.length+' receipt record(s) loaded.','ok');
}
function modeLabel(v){return ({upi:'UPI',cash:'Cash',bank_transfer:'Bank Transfer',cheque:'Cheque',other:'Other'})[v]||v||'—';}
function receiptNumber(){
 const d=new Date();const stamp=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
 return 'SE-'+stamp+'-'+Math.random().toString(36).slice(2,7).toUpperCase();
}
async function makePdf(r){
 if(!window.jspdf||!window.jspdf.jsPDF){say('formMessage','PDF library did not load. Please refresh and try again.','error');return;}
 const doc=new window.jspdf.jsPDF();
 doc.setDrawColor(20,91,55);doc.setLineWidth(0.8);doc.roundedRect(12,12,186,273,3,3);
 try{const response=await fetch('assets/logo.png');if(response.ok){const blob=await response.blob();const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(blob);});if(data)doc.addImage(data,'PNG',18,18,27,27);}}catch(e){}
 doc.setTextColor(20,91,55);doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text('SURYONIC ENERGY',51,27);
 doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(70,80,75);
 doc.text('Residential Solar Solutions | PM Surya Ghar Support',51,34);
 doc.text('suryonicenergy@gmail.com | +91 8797711255',51,40);
 doc.setDrawColor(190,210,198);doc.line(18,52,192,52);
 doc.setTextColor(20,91,55);doc.setFont('helvetica','bold');doc.setFontSize(17);doc.text('PAYMENT RECEIPT',105,67,{align:'center'});
 doc.setTextColor(35,45,40);doc.setFontSize(10);doc.setFont('helvetica','normal');
 doc.text('Receipt No.: '+r.receipt_no,20,83);doc.text('Payment Date: '+r.payment_date,20,92);
 doc.setFont('helvetica','bold');doc.text('Received from',20,111);doc.setFont('helvetica','normal');
 doc.text(String(r.customer_name||'Customer').slice(0,70),20,120);
 doc.text('Mobile: '+String(r.customer_mobile||'—'),20,129);
 doc.text('City / Village: '+String(r.customer_city||'—').slice(0,70),20,138);
 doc.setDrawColor(210,220,214);doc.line(20,150,190,150);
 doc.setFont('helvetica','bold');doc.text('Amount received',20,164);
 doc.setFontSize(21);doc.setTextColor(20,91,55);doc.text(money(r.amount),190,177,{align:'right'});
 doc.setFontSize(10);doc.setTextColor(35,45,40);doc.setFont('helvetica','normal');
 doc.text('Payment mode: '+modeLabel(r.payment_mode),20,194);
 doc.text('Transaction / Reference: '+String(r.reference_number||'Not provided').slice(0,70),20,204);
 const note=doc.splitTextToSize('Notes: '+String(r.notes||'—'),165);doc.text(note,20,216);
 doc.setDrawColor(210,220,214);doc.line(20,250,190,250);
 doc.setFontSize(9);doc.text('This receipt acknowledges the amount received by SURYONIC ENERGY.',20,260);
 doc.text('Please keep this receipt for your records.',20,267);
 doc.setFont('helvetica','bold');doc.text('Authorised Signatory',190,278,{align:'right'});
 doc.save(r.receipt_no+'.pdf');
}
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();say('loginMessage','Signing in…');
 const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
 if(error){say('loginMessage',error.message,'error');return;}await verifyAdmin();
});
$('logoutButton').addEventListener('click',async()=>{await client.auth.signOut();showLogin();});
$('receiptForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const customer=customers.find(c=>c.id===$('customer').value);
 const amount=Number($('amount').value);
 if(!customer){say('formMessage','Please select a customer.','error');return;}
 if(!Number.isFinite(amount)||amount<=0){say('formMessage','Enter a payment amount greater than zero.','error');return;}
 const button=$('saveButton');button.disabled=true;button.textContent='Saving…';say('formMessage','Saving payment receipt…');
 const record={receipt_no:receiptNumber(),customer_id:customer.id,customer_name:customer.name||'Customer',customer_mobile:customer.mobile||null,customer_city:customer.city||null,amount,payment_date:$('paymentDate').value,payment_mode:$('paymentMode').value,reference_number:$('reference').value.trim()||null,notes:$('notes').value.trim()||null};
 const {data,error}=await client.from('payment_receipts').insert(record).select('*').single();
 button.disabled=false;button.textContent='Save & Generate PDF Receipt';
 if(error){say('formMessage','Could not save receipt: '+error.message,'error');return;}
 await makePdf(data);$('receiptForm').reset();$('paymentDate').value=today();$('paymentMode').value='upi';say('formMessage','Receipt saved and PDF downloaded.','ok');await loadReceipts();
});
$('searchReceipts').addEventListener('input',renderReceipts);
verifyAdmin();
})();