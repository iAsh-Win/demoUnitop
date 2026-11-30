import { useEffect } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useStore } from './store/store';
import { Shell, Overlays } from './shell/Shell';
import { Login } from './shell/Login';
import { Empty, Page } from './ui/kit';
import { Overview, ControlTower, Alerts } from './pages/command';
import { Copilot, Knowledge } from './pages/copilot';
import { Crm, Account } from './pages/crm';
import { Enquiries, NewEnquiry, EnquiryDetail } from './pages/enquiry';
import { Proposals, ProposalDetail, Orders, CustomerPortal, SupplierPortal } from './pages/commercial';
import { Projects, ProjectDetail } from './pages/projects';
import { Documents, DocDetail, Procurement, PoDetail, RfqDetail, SupplierDetail } from './pages/engineering';
import { Inventory, Manufacturing, WorkOrderDetail, Quality } from './pages/operations';
import { Dispatches, ShipmentDetail, Commissionings, CommissioningDetail } from './pages/delivery';
import { Equipment, Passport, Service, TicketDetail, Spares, Monitoring } from './pages/service';
import { Finance, Reports, Automation, Users, MasterData, AuditPage } from './pages/admin';

const ROUTES: [string, () => React.ReactNode][] = [
  ['/', Overview], ['/control-tower', ControlTower], ['/copilot', Copilot], ['/alerts', Alerts],
  ['/crm', Crm], ['/crm/:id', Account], ['/enquiries', Enquiries], ['/enquiries/new', NewEnquiry], ['/enquiries/:id', EnquiryDetail],
  ['/proposals', Proposals], ['/proposals/:id', ProposalDetail], ['/orders', Orders], ['/customer-portal', CustomerPortal],
  ['/projects', Projects], ['/projects/:id', ProjectDetail], ['/documents', Documents], ['/documents/:id', DocDetail],
  ['/procurement', Procurement], ['/procurement/po/:id', PoDetail], ['/procurement/rfq/:id', RfqDetail], ['/procurement/supplier/:id', SupplierDetail], ['/supplier-portal', SupplierPortal],
  ['/inventory', Inventory], ['/manufacturing', Manufacturing], ['/manufacturing/:id', WorkOrderDetail], ['/quality', Quality],
  ['/dispatch', Dispatches], ['/dispatch/:id', ShipmentDetail], ['/commissioning', Commissionings], ['/commissioning/:id', CommissioningDetail],
  ['/equipment', Equipment], ['/equipment/:id', Passport], ['/service', Service], ['/service/:id', TicketDetail], ['/spares', Spares], ['/monitoring', Monitoring],
  ['/finance', Finance], ['/reports', Reports], ['/automation', Automation], ['/knowledge', Knowledge],
  ['/users', Users], ['/master-data', MasterData], ['/audit', AuditPage],
];

export function App() {
  const loggedIn = useStore((s) => s.loggedIn); const theme = useStore((s) => s.theme);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return (<>
    {!loggedIn ? <Login /> : <Shell><Routes>
      {ROUTES.map(([path, C]) => <Route key={path} path={path} element={<C />} />)}
      <Route path="*" element={<Page title="Page not found"><Empty title="This address does not match a module" action={<Link className="btn primary" to="/">Executive overview</Link>} /></Page>} />
    </Routes></Shell>}
    <Overlays />
  </>);
}
