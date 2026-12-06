import {Header,Footer} from './CinemaSite';
import policies from './data/policies.json';
const records=policies as Record<string,{title:string;html:string}>;
export function resolveLegalRoute(route:string){return Object.hasOwn(records,route)?route:null}
export default function LegalPage({route}:{route:string}){const policy=records[route];return <div className="cx cx-legal" id="top" data-legal-layout="4"><a className="cx-skip" href="#cx-main">Skip to content</a><Header route={route}/><main className="cx-shell" id="cx-main"><div className="cx-legal-breadcrumb"><a href="/">Home</a> / <a href="/site-map/">Site map</a> / {policy.title}</div><article className="cx-panel cx-legal-document" dangerouslySetInnerHTML={{__html:policy.html}}/></main><div className="cx-shell cx-footer-shell"><Footer/></div></div>}
