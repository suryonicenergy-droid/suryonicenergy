(function(){
'use strict';
const $=id=>document.getElementById(id);
const packages={
 1:{price:80000,areaMin:10,areaMax:15},
 2:{price:150000,areaMin:15,areaMax:25},
 3:{price:215000,areaMin:20,areaMax:35},
 4:{price:260000,areaMin:25,areaMax:45},
 5:{price:300000,areaMin:30,areaMax:55}
};
const fmt=n=>'₹'+Math.round(Number(n)||0).toLocaleString('en-IN');
const num=n=>Number.isFinite(Number(n))?Number(n):0;
let lastEstimate=null;
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function mode(name){
 const quick=name==='quick';
 $('quickPanel').hidden=!quick;$('advancedPanel').hidden=quick;
 $('quickModeBtn').classList.toggle('active',quick);$('advancedModeBtn').classList.toggle('active',!quick);
 $('quickModeBtn').setAttribute('aria-selected',String(quick));$('advancedModeBtn').setAttribute('aria-selected',String(!quick));
 $('calcResults').hidden=true;$('calcError').hidden=true;
}
function subsidy(kw,state,system,category){
 if(system!=='On-Grid'||category==='Commercial')return {central:0,bihar:0,total:0,note:'Subsidy is not estimated for this system/category selection. Confirm applicable scheme rules with the relevant authority.'};
 const eligibleCategory=category==='Residential CAPEX'||category==='Not sure';
 if(!eligibleCategory)return {central:0,bihar:0,total:0,note:'Eligibility must be checked before any subsidy can be estimated.'};
 const central=Math.min(kw,2)*30000+(kw>2?Math.min(kw-2,1)*18000:0);
 const biharWindow=new Date()<=new Date('2027-03-31T23:59:59+05:30');
 const bihar=state==='Bihar'&&biharWindow?Math.min(kw,2)*10000:0;
 const note=state==='Bihar'
 ?(biharWindow?'Bihar state assistance is a time-bound estimate under the state order, subject to CAPEX eligibility, application window, funding and approval. The published window is up to 31 March 2027.':'The time-bound Bihar state assistance window shown in the state order has ended; confirm whether any extension or fresh order is available.')
 :'Central assistance estimate only. State-level support, if any, is not included.';
 return {central,bihar,total:central+bihar,note};
}
function calculate(modeName){
 const advanced=modeName==='advanced';
 const units=num($(advanced?'advancedUnits':'quickUnits').value);
 const bill=num($(advanced?'advancedBill':'quickBill').value);
 const state=$(advanced?'advancedState':'quickState').value;
 if(!units||units<1||units>750){showError('Please enter monthly consumption between 1 and 750 units. For higher usage, request a custom system assessment.');return;}
 if(bill<0){showError('Please enter a valid monthly electricity bill.');return;}
 const tariffInput=advanced?num($('advancedTariff').value):0;
 const tariff=tariffInput>0?tariffInput:(bill>0?bill/units:0);
 const system=advanced?$('advancedSystem').value:'On-Grid';
 const effectiveSystem=system==='Not sure'?'On-Grid':system;
 const category=advanced?$('advancedEligibility').value:'Residential CAPEX';
 const kw=Math.max(1,Math.ceil(units/150));
 const pack=packages[kw]||null;
 const genMin=kw*120,genMax=kw*150,genAvg=kw*135;
 const price=pack?pack.price:null;
 const grant=subsidy(kw,state,effectiveSystem,category);
 const netCost=price===null?null:Math.max(0,price-grant.total);
 const monthlySavings=tariff>0?Math.min(bill>0?bill:units*tariff,Math.min(units,genAvg)*tariff*.8):null;
 const payback=monthlySavings&&netCost!==null?netCost/(monthlySavings*12):null;
 const area=pack?{min:pack.areaMin,max:pack.areaMax}:null;
 const sqft=area?{min:Math.round(area.min*10.764),max:Math.round(area.max*10.764)}:null;
 const roofArea=advanced?num($('advancedRoofArea').value):0;
 const roofType=advanced?$('advancedRoofType').value:'Not specified';
 const direction=advanced?$('advancedDirection').value:'Not specified';
 const shading=advanced?$('advancedShade').value:'Not specified';
 const phase=advanced?$('advancedPhase').value:'Not specified';
 const backup=advanced?$('backupRequired').checked:false;
 const roofOk=roofArea>0&&sqft?roofArea>=sqft.min:null;
 const result={mode:modeName,units,bill,tariff,state,kw,system:effectiveSystem,category,price,grant,netCost,genMin,genMax,genAvg,monthlySavings,payback,area,sqft,roofArea,roofOk,roofType,direction,shading,phase,backup,city:advanced?'': '',createdAt:new Date()};
 lastEstimate=result;
 render(result);
}
function showError(message){$('calcError').textContent=message;$('calcError').hidden=false;$('calcResults').hidden=true;}
function line(label,value,total){return '<div class="calc-line'+(total?' total':'')+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';}
function render(r){
 $('calcError').hidden=true;$('calcResults').hidden=false;
 $('resultSubtitle').textContent=r.mode==='quick'?'Quick estimate based on monthly electricity consumption.':'Detailed planning estimate based on your electricity use and roof information.';
 const capacity=r.kw+' kW';
 const gen=r.genMin.toLocaleString('en-IN')+'–'+r.genMax.toLocaleString('en-IN')+' units';
 const price=r.price===null?'Custom quote':fmt(r.price);
 const area=r.sqft?r.sqft.min.toLocaleString('en-IN')+'–'+r.sqft.max.toLocaleString('en-IN')+' sq. ft.':'Confirm after site survey';
 $('calcMetrics').innerHTML=[
  ['Recommended capacity',capacity,'Planning guide: 150 units per kW'],
  ['Estimated monthly generation',gen,'Indicative range; site conditions matter'],
  ['Existing website package price',price,'Before any eligible assistance'],
  ['Indicative roof area',area,'Actual layout needs site measurement']
 ].map(x=>'<article class="calc-metric"><span>'+x[0]+'</span><strong>'+x[1]+'</strong><small>'+x[2]+'</small></article>').join('');
 const subsidyLabel=r.grant.total?fmt(r.grant.total):'Not estimated';
 $('costBreakdown').innerHTML=line('Existing package price',r.price===null?'Custom quotation required':fmt(r.price))+line('Estimated central assistance',r.grant.central?fmt(r.grant.central):'—')+line('Estimated Bihar state assistance',r.grant.bihar?fmt(r.grant.bihar):'—')+line('Combined estimated assistance',subsidyLabel)+line('Indicative balance after assistance',r.netCost===null?'To be quoted':fmt(r.netCost),true)+'<p class="calc-note">'+esc(r.grant.note)+' Subsidy is not a discount from SURYONIC ENERGY and is not guaranteed.</p>';
 let roofHtml=line('Roof type',r.roofType)+line('Roof direction',r.direction)+line('Shading',r.shading)+line('Connection',r.phase);
 if(r.roofArea>0){roofHtml+=line('Available roof area',r.roofArea.toLocaleString('en-IN')+' sq. ft.')+line('Initial area check',r.roofOk?'May be sufficient':'May be insufficient');}
 if(r.backup)roofHtml+=line('Backup requirement','Battery / hybrid design assessment needed');
 if(r.system!=='On-Grid')roofHtml+=line('System note','Battery / off-grid design and pricing need a separate assessment');
 $('roofBreakdown').innerHTML=roofHtml+'<p class="calc-note">Roof area is a preliminary estimate only. Setbacks, panel dimensions, access paths, structural condition, orientation and shading must be checked on site.</p>';
 $('savingsBreakdown').innerHTML='<h3>Potential electricity savings</h3>'+
 (r.monthlySavings!==null?line('Indicative monthly savings',fmt(r.monthlySavings)):line('Savings estimate','Enter monthly bill or tariff in the calculator'))+
 (r.monthlySavings!==null?line('Indicative annual savings',fmt(r.monthlySavings*12)): '')+
 (r.payback!==null?line('Simple payback estimate',r.payback.toFixed(1)+' years'):line('Payback estimate','Not available without price and tariff inputs'))+
 '<p class="calc-note">Savings use an illustrative 80% value factor on estimated solar generation and are not a bill-credit guarantee. Actual results depend on tariff, self-consumption, export/net-metering rules, system losses and usage timing.</p>';
 const message=whatsappMessage(r);
 $('resultWhatsApp').href='https://wa.me/918797711255?text='+encodeURIComponent(message);
 $('calcLeadBox').dataset.ready='true';
 $('calcResults').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
function whatsappMessage(r){
 return 'Hello SURYONIC ENERGY, I would like a detailed solar quotation. Calculator mode: '+r.mode+'. Monthly usage: '+r.units+' units. Suggested size: '+r.kw+' kW. System: '+r.system+'. State: '+r.state+'. Indicative package price: '+(r.price===null?'Custom quote':fmt(r.price))+'. Please contact me for a site assessment.';
}
function pdf(){
 if(!lastEstimate)return;
 if(!window.jspdf||!window.jspdf.jsPDF){alert('PDF report is temporarily unavailable. Please try again or contact us on WhatsApp.');return;}
 const r=lastEstimate;const doc=new window.jspdf.jsPDF();
 const left=17;let y=20;
 doc.setFillColor(7,27,54);doc.rect(0,0,210,42,'F');
 doc.setTextColor(255,255,255);doc.setFontSize(19);doc.setFont('helvetica','bold');doc.text('SURYONIC ENERGY',left,18);
 doc.setFontSize(10);doc.setFont('helvetica','normal');doc.text('ROOFTOP SOLAR · PLANNING ESTIMATE',left,27);
 doc.setFontSize(9);doc.text('Generated: '+r.createdAt.toLocaleString('en-IN'),left,35);
 y=55;doc.setTextColor(7,27,54);doc.setFontSize(16);doc.setFont('helvetica','bold');doc.text('Your Solar Plan',left,y);y+=10;
 const rows=[
 ['Calculator mode',r.mode==='quick'?'Quick':'Advanced'],
 ['Monthly electricity use',r.units+' units'],
 ['Recommended capacity',r.kw+' kW'],
 ['Estimated monthly generation',r.genMin+'–'+r.genMax+' units'],
 ['Existing website package price',r.price===null?'Custom quotation':fmt(r.price)],
 ['Estimated central assistance',fmt(r.grant.central)],
 ['Estimated Bihar state assistance',fmt(r.grant.bihar)],
 ['Indicative balance after assistance',r.netCost===null?'To be quoted':fmt(r.netCost)],
 ['System preference',r.system],
 ['State',r.state],
 ['Estimated roof area',r.sqft?r.sqft.min+'–'+r.sqft.max+' sq. ft.':'Site assessment required'],
 ['Monthly savings estimate',r.monthlySavings===null?'Not available':fmt(r.monthlySavings)],
 ['Simple payback estimate',r.payback===null?'Not available':r.payback.toFixed(1)+' years']
 ];
 doc.setFontSize(10);doc.setFont('helvetica','normal');
 rows.forEach(([a,b])=>{if(y>265){doc.addPage();y=20;}doc.setTextColor(95,110,128);doc.text(a,left,y);doc.setTextColor(25,45,68);doc.setFont('helvetica','bold');doc.text(String(b),110,y);doc.setFont('helvetica','normal');y+=9;});
 y+=5;doc.setFontSize(8);doc.setTextColor(90,100,112);
 const note='IMPORTANT: Indicative estimate only, not an engineering design, final quotation, subsidy sanction or guaranteed savings. Package prices are existing website prices and must be confirmed. Subsidy depends on current government / DISCOM rules, consumer eligibility, application window, funding and approval. Generation, savings and roof suitability require site assessment.';
 const lines=doc.splitTextToSize(note,176);doc.text(lines,left,y);
 y+=lines.length*4+10;doc.setFontSize(9);doc.setTextColor(7,27,54);doc.text('Contact: +91 8797711255 | suryonicenergy@gmail.com',left,y);
 doc.save('Suryonic-Energy-Solar-Estimate.pdf');
}
async function submitLead(e){
 e.preventDefault();if(!lastEstimate)return;
 const name=$('leadName').value.trim();const mobile=$('leadMobile').value.trim();const digits=mobile.replace(/\D/g,'');
 if(name.length<2||digits.length<10||digits.length>13){$('leadMessage').textContent='Please enter your name and a valid mobile number.';return;}
 const r=lastEstimate;const city=$('leadCity').value.trim();const email=$('leadEmail').value.trim();
 const payload={name,mobile,email:email||null,city:city||null,calculator_mode:r.mode,monthly_units:r.units,monthly_bill:r.bill||null,tariff_per_unit:r.tariff||null,state:r.state,roof_area_sqft:r.roofArea||null,roof_type:r.roofType,system_type:r.system,roof_direction:r.direction,shading:r.shading,connection_phase:r.phase,backup_required:r.backup,recommended_kw:r.kw,estimated_generation_min:r.genMin,estimated_generation_max:r.genMax,estimated_price:r.price,estimated_central_subsidy:r.grant.central,estimated_bihar_subsidy:r.grant.bihar,estimated_total_subsidy:r.grant.total,estimated_net_cost:r.netCost,estimated_monthly_savings:r.monthlySavings,estimated_payback_years:r.payback,status:'new'};
 const waUrl='https://wa.me/918797711255?text='+encodeURIComponent(whatsappMessage(r)+' Customer: '+name+'. Mobile: '+mobile+'. City: '+(city||'Not provided')+'. Please confirm my enquiry.');
 const button=$('submitCalculatorLead');button.disabled=true;button.textContent='Submitting enquiry…';
 let waWindow=null;try{waWindow=window.open(waUrl,'_blank','noopener');}catch(err){}
 try{
  if(!window.supabase||!window.SURYONIC_SUPABASE_URL||!window.SURYONIC_SUPABASE_ANON_KEY)throw new Error('Enquiry database is not configured yet.');
  const client=window.supabase.createClient(window.SURYONIC_SUPABASE_URL,window.SURYONIC_SUPABASE_ANON_KEY);
  const {error}=await client.from('calculator_leads').insert(payload);
  if(error)throw error;
  $('leadMessage').textContent='Thank you! Your enquiry has been saved. WhatsApp is opening so you can send the same request to our team.';
  $('calculatorLeadForm').reset();
 }catch(err){
  console.error('Calculator lead submission failed:',err);
  $('leadMessage').textContent='We could not save your enquiry to the Admin Dashboard: '+err.message+'. Please send the request using WhatsApp.';
  if(!waWindow||waWindow.closed)$('resultWhatsApp').focus();
 }finally{button.disabled=false;button.textContent='Send Enquiry & Continue to WhatsApp →';}
}
$('quickModeBtn').addEventListener('click',()=>mode('quick'));
$('advancedModeBtn').addEventListener('click',()=>mode('advanced'));
$('quickCalculate').addEventListener('click',()=>calculate('quick'));
$('advancedCalculate').addEventListener('click',()=>calculate('advanced'));
$('downloadPdf').addEventListener('click',pdf);
$('calculatorLeadForm').addEventListener('submit',submitLead);
['quickUnits','quickBill','advancedUnits','advancedBill','advancedTariff','advancedRoofArea'].forEach(id=>$(id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();calculate(id.startsWith('quick')?'quick':'advanced');}}));
})();
