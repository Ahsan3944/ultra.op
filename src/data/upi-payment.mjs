// Keep the QR interoperable; only the explicit app buttons target a package.
export function buildUpiUri(fields){
  return 'upi://pay?'+Object.entries(fields).map(([key,value])=>encodeURIComponent(key)+'='+encodeURIComponent(value)).join('&');
}
export function paymentAppLinks(uri,platform){
  if(!uri.startsWith('upi://pay?'))throw new Error('Invalid UPI payment URI');
  if(platform==='android'){
    const intent=uri.replace(/^upi:\/\//,'intent://');
    return [
      {id:'phonepe',label:'Pay with PhonePe',href:intent+'#Intent;scheme=upi;package=com.phonepe.app;end'},
      {id:'gpay',label:'Pay with Google Pay',href:intent+'#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end'},
      {id:'upi',label:'Other UPI apps',href:uri}
    ];
  }
  if(platform==='ios')return [{id:'gpay',label:'Pay with Google Pay',href:'gpay://'+uri.replace('upi://','upi/')},{id:'upi',label:'Other UPI apps',href:uri}];
  return [];
}
