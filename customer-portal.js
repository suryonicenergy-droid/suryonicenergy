(()=> {
 const $=id=>document.getElementById(id);
 const client=window.supabase.createClient(window.SURYONIC_SUPABASE_URL,window.SURYONIC_SUPABASE_ANON_KEY);
 const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2});
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function message(text,kind=''){const el=$('portalMessage');el.textContent=text;el.className='small '+(kind==='error'?'portal-error':kind==='ok'?'portal-ok':'');}
 function showTracking(user){$('authCard').classList.add('portal-hidden');$('trackingCard').classList.remove('portal-hidden');$('portalSignedIn').textContent='Signed in as '+(user.email||user.phone||'verified customer');}
 function showAuth(){ $('trackingCard').classList.add('portal-hidden');$('authCard').classList.remove('portal-hidden');}
 function normalizePhone(value){let digits=String(value||'').replace(/\D/g,'');if(digits.length===10)digits='91'+digits;if(digits.length===12&&digits.startsWith('91'))return '+'+digits;if(String(value).trim().startsWith('+')&&digits.length>=10)return '+'+digits;return '';}
 async function loadTracking(user){
  showTracking(user);$('trackingMessage').textContent='Loading your project details…';
  let query=client.from('customer_portal_tracking').select('id,customer_name,customer_email,customer_phone,mobile,city,service,system_size_kw,enquiry_status,installation_stage,installation_date,installation_completed_date,deal_amount,advance_payment,payment_status,updated_at');
  if(user.email) query=query.eq('customer_email',user.email.toLowerCase());
  else if(user.phone){const digits=user.phone.replace(/\D/g,'');const last10=digits.slice(-10);query=query.in('customer_phone',[user.phone,last10,'+91'+last10,'91'+last10]);}
  else {$('trackingMessage').textContent='This account has no verified email or phone number.';return;}
  const {data,error}=await query.order('updated_at',{ascending:false});
  if(error){$('trackingMessage').textContent='Could not load tracking details. Please contact support. ('+error.message+')';return;}
  if(!data||!data.length){$('trackingMessage').textContent='No project is linked to this login yet. Please use the same email or mobile number registered with your enquiry.';$('trackingRecords').innerHTML='';return;}
  $('trackingMessage').textContent=data.length+' project record(s) found.';
  $('trackingRecords').innerHTML=data.map((r,i)=>'<article class="portal-card"><h3>'+esc(r.customer_name||'Solar Customer')+(data.length>1?' — Project '+(i+1):'')+'</h3><div class="portal-grid">'+
   stat('System Size',r.system_size_kw?esc(r.system_size_kw)+' kW':'Not updated')+
   stat('Location',esc(r.city||'Not updated'))+
   stat('Project Status',esc(r.enquiry_status||'Pending'))+
   stat('Installation Stage',esc(r.installation_stage||'Enquiry'))+
   stat('Planned Installation',esc(r.installation_date||'Not scheduled'))+
   stat('Installation Completed',esc(r.installation_completed_date||'Not completed'))+
   stat('Quotation / Deal Amount',money(r.deal_amount))+
   stat('Advance Received',money(r.advance_payment))+
   stat('Payment Status',esc(r.payment_status||'Pending'))+
   '</div><p class="small">Last updated: '+esc(r.updated_at?new Date(r.updated_at).toLocaleString('en-IN'):'Not available')+'</p></article>').join('');
 }
 function stat(label,value){return '<div class="portal-stat"><span>'+label+'</span><strong>'+value+'</strong></div>';}
 async function init(){const {data:{session}}=await client.auth.getSession();if(session?.user)await loadTracking(session.user);}
 $('portalLoginForm').addEventListener('submit',async e=>{e.preventDefault();const email=$('portalEmail').value.trim().toLowerCase(),password=$('portalPassword').value;message('Signing in…');const {data,error}=await client.auth.signInWithPassword({email,password});if(error){message(error.message,'error');return;}message('Login successful.','ok');await loadTracking(data.user);});
 $('portalSignupButton').addEventListener('click',async()=>{const email=$('portalEmail').value.trim().toLowerCase(),password=$('portalPassword').value;if(!email||password.length<8){message('Enter your registered email and a password of at least 8 characters.','error');return;}message('Creating account…');const {data,error}=await client.auth.signUp({email,password});if(error){message(error.message,'error');return;}if(data.session?.user){message('Account created. Loading your project…','ok');await loadTracking(data.session.user);}else{message('Account request submitted. Please verify your email using the link sent to your inbox, then sign in.','ok');}});
 $('portalResetButton').addEventListener('click',async()=>{const email=$('portalEmail').value.trim().toLowerCase();if(!email){message('Enter your registered email first.','error');return;}const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});message(error?error.message:'If this email has an account, a password reset link has been sent.',error?'error':'ok');});
 $('portalPhoneSendButton').addEventListener('click',async()=>{const phone=normalizePhone($('portalPhone').value);if(!phone){message('Enter a valid 10-digit Indian mobile number.','error');return;}$('portalPhone').dataset.normalized=phone;message('Sending OTP…');const {error}=await client.auth.signInWithOtp({phone,options:{shouldCreateUser:true}});if(error){message(error.message,'error');return;}$('portalOtpArea').classList.remove('portal-hidden');message('OTP sent. Enter the code received on your mobile.','ok');});
 $('portalPhoneVerifyButton').addEventListener('click',async()=>{const phone=$('portalPhone').dataset.normalized,token=$('portalOtp').value.trim();if(!phone||!token){message('Enter the mobile OTP first.','error');return;}message('Verifying OTP…');const {data,error}=await client.auth.verifyOtp({phone,token,type:'sms'});if(error){message(error.message,'error');return;}message('Mobile verified. Login successful.','ok');await loadTracking(data.user);});
 $('portalLogoutButton').addEventListener('click',async()=>{await client.auth.signOut();$('trackingRecords').innerHTML='';showAuth();message('You have signed out.');});
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT')showAuth();});
 init();
})();