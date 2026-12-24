import FreightStationsPage from './components/FreightStationsPage';
import DepartureAirportSettings from './components/DepartureAirportSettings';
import {billLinks,departureBills,linkedDeparture} from './components/billDepartureLinks';
import TruckingPage from './components/TruckingPage';
import React, { useState, useRef, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import TableSection from './components/TableSection';
import CreateModal from './components/CreateModal';
import NotificationToast, { ToastMessage } from './components/NotificationToast';
import RuleConfigPage from './components/RuleConfigPage';
import WarehouseTransitOutPage from './components/WarehouseTransitOutPage';
import OverseasTransitPage from './components/OverseasTransitPage';
import WarehouseShipmentPage from './components/WarehouseShipmentPage';
import BillOfLadingPage from './components/BillOfLadingPage';
import { useBillExportDownloads } from './components/useBillExportDownloads';
import OvertimeWaybillsPage from './components/OvertimeWaybillsPage';
import OverseasTransitOrderPage from './components/OverseasTransitOrderPage';
import OverseasWarehouseInterceptPage, { cancelInterceptsByWaybill, getCancelableInterceptWaybillIds, getActiveInterceptWaybillIds, initializeMockCancelableIntercepts, getInterceptInstructionRows } from './components/OverseasWarehouseInterceptPage';
import ExpressOrderPage from './components/ExpressOrderPage';
import ExpressAccountPage from './components/ExpressAccountPage';
import ReceivableDetailsPage from './components/ReceivableDetailsPage';
import ReceivableExpensesPage from './components/ReceivableExpensesPage';
import ReceivableBillsPage from './components/ReceivableBillsPage';
import SurchargeReviewPage from './components/SurchargeReviewPage';
import SurchargeRulesPage, { SurchargeDemo } from './components/SurchargeRulesPage';
import { exampleWaybill, reviewExample } from './components/surchargeWorkflow';
import { loadExpressAccountSettings, saveExpressAccountSettings, type ExpressAccountSettings, type ExpressChannel } from './components/expressAccountSettings';
import { loadUparcelExpressOrders, saveUparcelExpressOrders } from './components/expressOrderRecords';
import UserManagementPage from './components/UserManagementPage';
import CustomerManagementPage, { type CustomerCreateSeed } from './components/CustomerManagementPage';
import IntendedCustomerPage from './components/IntendedCustomerPage';
import MarketingDashboardPage from './components/MarketingDashboardPage';
import CustomerInstructionCreatePage from './components/CustomerInstructionCreatePage';
import InstructionListPage from './components/InstructionListPage';
import InstructionManagementPage from './components/InstructionManagementPage';
import OverseasStorageInventoryPage from './components/OverseasStagingInventoryPage';
import ReservedOrderPage from './components/ReservedOrderPage';
import { reservationMultiFbaMockWaybills, reservationSourceMockWaybills } from './components/reservationWaybillMocks';
import { loadWaybillAttachments, saveWaybillAttachments } from './components/waybillAttachmentStore';
import { Waybill, OrderType, WaybillChangeLog, OverseasInterceptRequest } from './types';
import { Settings, HelpCircle, Layers, ShieldCheck, Mail, Phone, Calendar } from 'lucide-react';

const workspaceHashByTab: Record<string, string> = {
  拦截管理: '#overseas-intercept',
  预留单: '#reserved-orders',
  提单: '#bill-of-lading',
  快递单: '#express-orders',
  指令管理: '#instruction-management',
  指令列表: '#instruction-list',
  暂存管理: '#overseas-storage',
  运单时效监控: '#overtime-waybills',
  快递账号: '#express-accounts',
  客户: '#customers',
  海外中转单: '#overseas-transit-orders',
  应收明细: '#receivable-details',
  应收费用: '#receivable-expenses',
  应收对账单: '#receivable-bills',
  附加费审核: '#surcharge-review',
  货站: '#freight-stations',
  拖车费单价配置: '#trucking-rules',
  附加费规则配置: '#surcharge-rules',
  运单: '#waybills',
};
const initialWorkspaceTab = Object.keys(workspaceHashByTab).find(tab => workspaceHashByTab[tab] === location.hash) || '运单';
const waybillInsuranceStorageKey = 'tiantu-waybill-buy-insurance-v1';

function readWaybillInsurance(): Record<string, unknown> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(waybillInsuranceStorageKey) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved as Record<string, unknown>;
  } catch { /* Use the waybill's existing value if the local copy is unavailable. */ }
  return {};
}

export default function App() {
  const billExport = useBillExportDownloads();
  // Tabs management
  const [openTabs, setOpenTabs] = useState<string[]>(initialWorkspaceTab === '运单' ? ['运单', '常量管理'] : ['运单', '常量管理', initialWorkspaceTab]);
  const [currentTab, setCurrentTab] = useState<string>(initialWorkspaceTab);
  const [expenseTarget, setExpenseTarget] = useState('');
  const [currentSubView, setCurrentSubView] = useState<string>(initialWorkspaceTab);
  const [expressAccountSettings, setExpressAccountSettings] = useState(loadExpressAccountSettings);
  const [uparcelExpressOrders, setUparcelExpressOrders] = useState(loadUparcelExpressOrders);
  const [customerCreateSeed, setCustomerCreateSeed] = useState<CustomerCreateSeed | null>(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('塘厦仓');

  // Keep the waybill list as the default landing view after refresh.
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [modalOrderType, setModalOrderType] = useState<OrderType>('快捷下单');

  // Active Toast list
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingOverseasIntercepts, setPendingOverseasIntercepts] = useState<OverseasInterceptRequest[]>([]);
  const [cancelInterceptWaybillIds, setCancelInterceptWaybillIds] = useState<string[]>([]);

  // Function to drop a new notification toast
  const addToast = (text: string, type: 'success' | 'info' | 'warning' = 'info') => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts(prev => [...prev, { id, text, type }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // ─── Waybill Change Log ────────────────────────────────────────────────────
  const [waybillLogs, setWaybillLogs] = useState<WaybillChangeLog[]>([
    {
      id: 1, waybillId: 'HD2606161063', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '天朗（付豪）',
      timestamp: '2026-06-16 15:42:25',
    },
    {
      id: 2, waybillId: 'HD2606161063', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '9610', operator: '天朗（付豪）',
      timestamp: '2026-06-16 15:42:25',
    },
    {
      id: 3, waybillId: 'HD2606161063', action: '修改', field: '贸易方式',
      oldValue: '9610', newValue: '9710', operator: '张运营',
      timestamp: '2026-06-17 10:15:30',
    },
    {
      id: 4, waybillId: 'HD2606161063', action: '修改', field: '贸易方式',
      oldValue: '9710', newValue: '9610', operator: '天朗（付豪）',
      timestamp: '2026-06-18 14:22:10',
    },
    {
      id: 5, waybillId: 'HD2606161063', action: '修改', field: '状态',
      oldValue: '待揽收', newValue: '已收货', operator: '李客服',
      timestamp: '2026-06-19 09:08:45',
    },
    {
      id: 6, waybillId: 'HD2606161099', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '天朗（付豪）',
      timestamp: '2026-06-16 14:15:22',
    },
    {
      id: 7, waybillId: 'HD2606161099', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '9710', operator: '天朗（付豪）',
      timestamp: '2026-06-16 14:15:22',
    },
    {
      id: 8, waybillId: 'HD2606161099', action: '修改', field: '贸易方式',
      oldValue: '9710', newValue: '9810', operator: '张运营',
      timestamp: '2026-06-17 16:33:21',
    },
    {
      id: 9, waybillId: 'HD2606161099', action: '修改', field: '状态',
      oldValue: '待揽收', newValue: '转运中', operator: '天朗（付豪）',
      timestamp: '2026-06-18 08:12:05',
    },
    {
      id: 10, waybillId: 'HD2606161099', action: '修改', field: '贸易方式',
      oldValue: '9810', newValue: '9710', operator: '天朗（付豪）',
      timestamp: '2026-06-19 11:20:37',
    },
    {
      id: 11, waybillId: 'HD2606162231', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '张运营',
      timestamp: '2026-06-16 13:02:11',
    },
    {
      id: 12, waybillId: 'HD2606162231', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '9810', operator: '张运营',
      timestamp: '2026-06-16 13:02:11',
    },
    {
      id: 13, waybillId: 'HD2606162231', action: '修改', field: '状态',
      oldValue: '待揽收', newValue: '异常件', operator: '李客服',
      timestamp: '2026-06-17 15:44:50',
    },
    {
      id: 14, waybillId: 'HD2606163345', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '天朗（付豪）',
      timestamp: '2026-06-16 11:24:55',
    },
    {
      id: 15, waybillId: 'HD2606163345', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '0110', operator: '天朗（付豪）',
      timestamp: '2026-06-16 11:24:55',
    },
    {
      id: 16, waybillId: 'HD2606163345', action: '修改', field: '贸易方式',
      oldValue: '0110', newValue: '1039', operator: '张运营',
      timestamp: '2026-06-18 09:30:12',
    },
    {
      id: 17, waybillId: 'HD2606164412', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '李客服',
      timestamp: '2026-06-16 09:12:44',
    },
    {
      id: 18, waybillId: 'HD2606164412', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '1039', operator: '李客服',
      timestamp: '2026-06-16 09:12:44',
    },
    {
      id: 19, waybillId: 'HD2606164412', action: '修改', field: '贸易方式',
      oldValue: '1039', newValue: '9610', operator: '天朗（付豪）',
      timestamp: '2026-06-20 14:55:38',
    },
    {
      id: 20, waybillId: 'HD2606158812', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '天朗（付豪）',
      timestamp: '2026-06-15 16:32:10',
    },
    {
      id: 21, waybillId: 'HD2606158812', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '9610', operator: '天朗（付豪）',
      timestamp: '2026-06-15 16:32:10',
    },
    {
      id: 22, waybillId: 'HD2606158812', action: '修改', field: '状态',
      oldValue: '待揽收', newValue: '已收货', operator: '张运营',
      timestamp: '2026-06-16 10:05:22',
    },
    {
      id: 23, waybillId: 'HD2606157720', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '张运营',
      timestamp: '2026-06-15 14:08:19',
    },
    {
      id: 24, waybillId: 'HD2606157720', action: '修改', field: '贸易方式',
      oldValue: '(空)', newValue: '9710', operator: '天朗（付豪）',
      timestamp: '2026-06-16 11:30:45',
    },
    {
      id: 25, waybillId: 'HD2606157720', action: '修改', field: '贸易方式',
      oldValue: '9710', newValue: '(空)', operator: '李客服',
      timestamp: '2026-06-17 08:20:15',
    },
    {
      id: 26, waybillId: 'HD2606156638', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '天朗（付豪）',
      timestamp: '2026-06-15 10:36:42',
    },
    {
      id: 27, waybillId: 'HD2606156638', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '0110', operator: '天朗（付豪）',
      timestamp: '2026-06-15 10:36:42',
    },
    {
      id: 28, waybillId: 'HD2606156638', action: '修改', field: '贸易方式',
      oldValue: '0110', newValue: '9810', operator: '张运营',
      timestamp: '2026-06-16 15:22:33',
    },
    {
      id: 29, waybillId: 'HD2606156638', action: '修改', field: '状态',
      oldValue: '待揽收', newValue: '转运中', operator: '李客服',
      timestamp: '2026-06-17 09:18:07',
    },
    {
      id: 30, waybillId: 'HD2606145526', action: '创建', field: '运单',
      oldValue: '-', newValue: '创建运单', operator: '张运营',
      timestamp: '2026-06-14 17:22:08',
    },
    {
      id: 31, waybillId: 'HD2606145526', action: '创建', field: '贸易方式',
      oldValue: '-', newValue: '1039', operator: '张运营',
      timestamp: '2026-06-14 17:22:08',
    },
    {
      id: 32, waybillId: 'HD2606145526', action: '修改', field: '贸易方式',
      oldValue: '1039', newValue: '9610', operator: '天朗（付豪）',
      timestamp: '2026-06-16 13:40:11',
    },
    {
      id: 33, waybillId: 'HD2606145526', action: '修改', field: '贸易方式',
      oldValue: '9610', newValue: '0110', operator: '天朗（付豪）',
      timestamp: '2026-06-18 10:55:28',
    },
    {
      id: 34, waybillId: 'HD2606145526', action: '修改', field: '状态',
      oldValue: '转运中', newValue: '已收货', operator: '李客服',
      timestamp: '2026-06-20 16:08:44',
    },
  ]);
  const logIdRef = useRef(35);

  const addWaybillLog = (
    waybillId: string,
    action: WaybillChangeLog['action'],
    field: string,
    oldValue: string,
    newValue: string,
    operator = '天朗（付豪）',
  ) => {
    const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const entry: WaybillChangeLog = {
      id: logIdRef.current++,
      waybillId,
      action,
      field,
      oldValue,
      newValue,
      operator,
      timestamp,
    };
    setWaybillLogs(prev => [entry, ...prev]);
  };

  // Mock Logistics Data - Pre-populated with details identical to the user's screenshot
  const [waybills, setWaybills] = useState<Waybill[]>(() => {
    const savedInsurance = readWaybillInsurance();
    const links = billLinks();
    const bills = departureBills();
    return ([
    exampleWaybill, reviewExample,
    {
      ...exampleWaybill, id:'TT-TRUCK-004', groupCode:'TT-TRUCK-004', fbaCode:'FBA-TRUCK-004',
      description:'拖车费联动演示', station:'厦门仓', customerName:'演示客户 · 拖车费',
      createTime:'2026-12-08 10:20:00', pickupTime:'2026-12-08 17:00:00', departurePort:'', status:'已收货',
    },
    {
      id: 'HD2606161063',
      fbaCode: 'FBA19G6M4C7B',
      description: '需要补充报关抬头, 已到港',
      createTime: '2026-06-16 15:42:25',
      pickupTime: '2026-06-16 16:43:57',
      groupCode: 'USSZ202606160504',
      carrier: '美线海卡',
      zipCode: '85043-2356',
      station: '塘厦仓',
      departurePort: '盐田港',
      customerType: 'vip',
      status: '已收货',
      packagesCount: 15,
      country: '美国',
      insurance: true,
      remarks: '请尽快核对随箱发票',
      customerName: '深圳天图电子有限公司 (VIP)',
      customsDeclarationType: '报关退税',
      tradeMode: '9610'
    },
    {
      id: 'HD2606161099',
      fbaCode: 'FBA19G6N5Y1Z',
      description: '美森快船VIP装运中',
      createTime: '2026-06-16 14:15:22',
      pickupTime: '2026-06-16 15:00:23',
      groupCode: 'USSZ202606160504',
      carrier: '美线空派',
      zipCode: '90001-A42',
      station: '塘厦仓',
      departurePort: '青岛港',
      customerType: 'vip',
      status: '转运中',
      packagesCount: 4,
      country: '美国',
      insurance: false,
      remarks: '带锂电池产品',
      customerName: '付豪跨境电商事业群',
      customsDeclarationType: '托管报关',
      tradeMode: '9710'
    },
    {
      id: 'HD2606162231',
      fbaCode: 'FBA21KK9D12W',
      description: '包装破损，已安排重新缠膜',
      createTime: '2026-06-16 13:02:11',
      pickupTime: '2026-06-16 14:15:33',
      groupCode: 'USSZ202606161109',
      carrier: '英线海卡',
      zipCode: 'EC1A-1BB',
      station: '广州仓',
      departurePort: '上海港',
      customerType: '基础价格',
      status: '异常件',
      packagesCount: 30,
      country: '英国',
      insurance: true,
      remarks: '品名: 蓝牙耳机充电仓',
      customerName: '深圳天图电子有限公司 (VIP)',
      customsDeclarationType: '报关退税',
      tradeMode: '9810'
    },
    {
      id: 'HD2606163345',
      fbaCode: 'FBA19X8B7C9D',
      description: '空运普货3日急件',
      createTime: '2026-06-16 11:24:55',
      pickupTime: '未揽收',
      groupCode: 'USSZ202606161405',
      carrier: '德线空派',
      zipCode: '80331-MUC',
      station: '义乌仓',
      departurePort: '宁波港',
      customerType: '基础价格',
      status: '待揽收',
      packagesCount: 8,
      country: '德国',
      insurance: false,
      remarks: '纸箱尺寸 40*40*50',
      customerName: '常晟供应链集团',
      customsDeclarationType: '报关退税',
      tradeMode: '0110'
    },
    {
      id: 'HD2606164412',
      fbaCode: 'FBA19K7C5W2Y',
      description: '大件托盘海运拼车',
      createTime: '2026-06-16 09:12:44',
      pickupTime: '2026-06-16 10:22:15',
      groupCode: 'USSZ202606160504',
      carrier: '美线海卡',
      zipCode: '85043-2356',
      station: '义乌仓',
      departurePort: '盐田港',
      customerType: 'vip',
      status: '转运中',
      packagesCount: 22,
      country: '美国',
      insurance: true,
      remarks: '2个托盘缠拉伸膜',
      customerName: '上海豪迅美中快递中心',
      customsDeclarationType: '托管报关',
      tradeMode: '1039'
    },
    {
      id: 'HD2606158812',
      fbaCode: 'FBA24M9V1K3S',
      description: '清关顺利，已经交付UPS派送',
      createTime: '2026-06-15 16:32:10',
      pickupTime: '2026-06-15 18:22:30',
      groupCode: 'USSZ202606159981',
      carrier: '美线海卡',
      zipCode: '90001-F32B',
      station: '塘厦仓',
      customerType: '基础价格',
      status: '已收货',
      packagesCount: 12,
      country: '美国',
      insurance: true,
      remarks: '后补清关要素',
      customerName: '英国海航直运有限公司',
      customsDeclarationType: '报关退税',
      tradeMode: '9610'
    },
    {
      id: 'HD2606157720',
      fbaCode: 'FBA25Q1A8L2N',
      description: '资料待补齐，贸易方式未确认',
      createTime: '2026-06-15 14:08:19',
      pickupTime: '未揽收',
      groupCode: 'USSZ202606157720',
      carrier: '美线海卡',
      zipCode: '91752-ONT8',
      station: '塘厦仓',
      departurePort: '青岛港',
      customerType: '普通客户',
      status: '待揽收',
      packagesCount: 6,
      country: '美国',
      insurance: false,
      remarks: '客户暂未提交报关贸易方式',
      customerName: '东莞跨境贸易样品客户',
      customsDeclarationType: '报关退税'
    },
    {
      id: 'HD2606156638',
      fbaCode: 'FBA26B7C2M9P',
      description: '托管资料审核中',
      createTime: '2026-06-15 10:36:42',
      pickupTime: '2026-06-15 12:05:18',
      groupCode: 'USSZ202606156638',
      carrier: '美线空派',
      zipCode: '90001-LAX',
      station: '塘厦仓',
      departurePort: '上海港',
      customerType: '基础价格',
      status: '转运中',
      packagesCount: 9,
      country: '美国',
      insurance: true,
      remarks: '旧单迁移，贸易方式为空',
      customerName: '深圳星链家居出口部',
      customsDeclarationType: '托管报关'
    },
    {
      id: 'HD2606145526',
      fbaCode: 'FBA27N4R6T8V',
      description: '欧洲线普货待补申报',
      createTime: '2026-06-14 17:22:08',
      pickupTime: '2026-06-14 18:40:30',
      groupCode: 'USSZ202606145526',
      carrier: '英线海卡',
      zipCode: '80331-MUC',
      station: '广州仓',
      departurePort: '宁波港',
      customerType: 'vip',
      status: '已收货',
      packagesCount: 18,
      country: '德国',
      insurance: false,
      remarks: '历史导入数据未带贸易方式字段',
      customerName: '上海欧线供应链客户'
    },
    ...reservationSourceMockWaybills,
    ...reservationMultiFbaMockWaybills,
    ] as Waybill[]).map(waybill => {
      const saved = savedInsurance[waybill.id];
      return {
        ...waybill,
        ...linkedDeparture(waybill.id,links,bills),
        buyInsurance: typeof saved === 'boolean' ? saved : waybill.buyInsurance ?? false,
        attachments: loadWaybillAttachments(waybill.id, waybill.attachments),
      };
    });
  });

  useEffect(() => {
    initializeMockCancelableIntercepts(waybills);
  }, []);

  // Tab operators
  const handleTabChange = (tabName: string) => {
    setCurrentTab(tabName);
    if (tabName !== '应收明细') setExpenseTarget('');
    setCurrentSubView(tabName);
    history.replaceState(null, '', `${location.pathname}${location.search}${workspaceHashByTab[tabName] || ''}`);
    addToast(`导航至 [${tabName}] 工作窗口`, 'info');
  };

  const handleCreateOverseasIntercept = (requests: OverseasInterceptRequest[]) => {
    if (requests.length === 0) return;
    setPendingOverseasIntercepts((currentRequests) => {
      const existingIds = new Set(currentRequests.map((request) => request.id));
      return [...currentRequests, ...requests.filter((request) => !existingIds.has(request.id))];
    });

    const targetTab = '拦截管理';
    setCurrentSubView(targetTab);
    setOpenTabs((tabs) => tabs.includes(targetTab) ? tabs : [...tabs, targetTab]);
    setCurrentTab(targetTab);
    addToast(`已创建 ${requests.length} 门海外拦截任务，自动进入“拦截中”页面`, 'success');
  };

  const handleCloseTab = (tabName: string) => {
    const updatedTabs = openTabs.filter(t => t !== tabName);
    setOpenTabs(updatedTabs);
    
    // Auto shift active tab
    if (currentTab === tabName) {
      const nextTab = updatedTabs[updatedTabs.length - 1] || '运单';
      setCurrentTab(nextTab);
      setCurrentSubView(nextTab);
      history.replaceState(null, '', `${location.pathname}${location.search}${workspaceHashByTab[nextTab] || ''}`);
    }
    addToast(`已关闭 [${tabName}] 标签页`, 'info');
  };

  // Add new manual waybill callback
  const handleSaveWaybill = (newWaybill: Waybill) => {
    setWaybills(prev => [{ ...newWaybill, buyInsurance: newWaybill.buyInsurance ?? false }, ...prev]);
    addWaybillLog(newWaybill.id, '创建', '运单', '-', '创建运单');
    if (newWaybill.customsDeclarationType) {
      addWaybillLog(newWaybill.id, '创建', '报关方式', '-', newWaybill.customsDeclarationType);
    }
    if (newWaybill.tradeMode) {
      addWaybillLog(newWaybill.id, '创建', '贸易方式', '-', newWaybill.tradeMode);
    }
  };

  // Delete waybills
  const handleDeleteWaybills = (idsToDelete: string[]) => {
    setWaybills(prev => {
      idsToDelete.forEach(id => {
        const w = prev.find(x => x.id === id);
        if (w) {
          addWaybillLog(id, '删除', '运单', w.tradeMode || '-', '已删除');
        }
      });
      return prev.filter(w => !idsToDelete.includes(w.id));
    });
  };

  // Update Waybill Status
  const handleUpdateWaybillStatus = (id: string, nextStatus: Waybill['status']) => {
    setWaybills(prev => prev.map(w => {
      if (w.id === id) {
        const oldStatus = w.status;
        let updateTime = w.pickupTime;
        if (nextStatus !== '待揽收' && w.pickupTime === '未揽收') {
          updateTime = new Date().toISOString().slice(0, 19).replace('T', ' ');
        } else if (nextStatus === '待揽收') {
          updateTime = '未揽收';
        }
        addWaybillLog(id, '修改', '状态', oldStatus, nextStatus);
        return { ...w, status: nextStatus, pickupTime: updateTime };
      }
      return w;
    }));
  };

  const handleUpdateWaybill = (id: string, patch: Partial<Waybill>) => {
    if (patch.attachments !== undefined) saveWaybillAttachments(id, patch.attachments);
    setWaybills(prev => prev.map(w => {
      if (w.id === id) {
        // Log customsDeclarationType changes
        if (patch.customsDeclarationType !== undefined && patch.customsDeclarationType !== w.customsDeclarationType) {
          addWaybillLog(id, '修改', '报关方式', w.customsDeclarationType || '(空)', patch.customsDeclarationType);
        }
        // Log tradeMode changes
        if (patch.tradeMode !== undefined && patch.tradeMode !== w.tradeMode) {
          addWaybillLog(id, '修改', '贸易方式', w.tradeMode || '(空)', patch.tradeMode);
        }
        // Log other notable field changes
        if (patch.status !== undefined && patch.status !== w.status) {
          addWaybillLog(id, '修改', '状态', w.status, patch.status);
        }
        return { ...w, ...patch };
      }
      return w;
    }));
  };

  const handleUpdateWaybillInsurance = (ids: string[], buyInsurance: boolean): boolean => {
    const saved = readWaybillInsurance();
    for (const id of ids) saved[id] = buyInsurance;
    try {
      localStorage.setItem(waybillInsuranceStorageKey, JSON.stringify(saved));
    } catch {
      return false;
    }
    const selected = new Set(ids);
    setWaybills(current => current.map(waybill => selected.has(waybill.id) ? { ...waybill, buyInsurance } : waybill));
    return true;
  };

  const updateExpressAccountSettings = (settings: ExpressAccountSettings) => {
    try {
      saveExpressAccountSettings(settings);
    } catch {
      addToast('快递账号配置保存失败，请检查浏览器存储后重试', 'warning');
      return false;
    }
    setExpressAccountSettings(settings);
    return true;
  };

  const navigateToView = (view: string) => {
    setCurrentSubView(view);
    setOpenTabs(tabs => tabs.includes(view) ? tabs : [...tabs, view]);
    handleTabChange(view);
  };

  const createUparcelOrders = (selectedWaybills: Waybill[], channels: ExpressChannel[]) => {
    try {
      const { orders, addedCount } = saveUparcelExpressOrders(selectedWaybills, channels);
      setUparcelExpressOrders(orders);
      addToast(addedCount ? `已创建 ${addedCount} 条 Uparcel 待处理快递单` : '所选运单已有 Uparcel 待处理快递单', addedCount ? 'success' : 'info');
      navigateToView('快递单');
      return true;
    } catch {
      addToast('快递单保存失败，请重试', 'warning');
      return false;
    }
  };

  const startCustomerOpening: NonNullable<React.ComponentProps<typeof IntendedCustomerPage>['onStartOpening']> = customer => {
    setCustomerCreateSeed({
      requestId: Date.now(),
      sourceCode: customer.code,
      companyName: customer.companyName,
      businessRep: customer.businessRep,
      merchandiser: customer.merchandiser,
    });
    navigateToView('客户');
  };
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100">
      
      {/* Sidebar subsystem (Multi-level custom panel) */}
      <Sidebar
        currentSubView={currentSubView}
        onSubViewChange={navigateToView}
      />

      {/* Primary Workspace Panel */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header toolbar component */}
        <Header
          billExportDownloads={billExport.downloads}
          currentTab={currentTab}
          onTabChange={handleTabChange}
          selectedWarehouse={selectedWarehouse}
          onWarehouseChange={setSelectedWarehouse}
          openTabs={openTabs}
          onCloseTab={handleCloseTab}
          addToast={addToast}
        />

        {/* Inner page router/view switch by Tabs */}
        {currentTab === '运单' || currentTab === '跟单运单' || currentTab === '业务运单' ? (
          <TableSection
            expressAccountSettings={expressAccountSettings}
            onCreateUparcelOrders={createUparcelOrders}
            showWaybillExpressActions={currentTab === '运单'}
            waybills={waybills}
            waybillLogs={waybillLogs}
            onAddWaybillClick={(orderType: OrderType) => {
              setModalOrderType(orderType);
              setIsCreateOpen(true);
              addToast(`手动申报面板 [${orderType}] 连接中`, 'info');
            }}
            onDeleteWaybills={handleDeleteWaybills}
            onUpdateWaybillStatus={handleUpdateWaybillStatus}
            onUpdateWaybill={handleUpdateWaybill}
            onUpdateWaybillInsurance={handleUpdateWaybillInsurance}
            onCreateOverseasIntercept={handleCreateOverseasIntercept}
            onBatchCancelIntercept={(ids) => {
              const count = cancelInterceptsByWaybill(ids, pendingOverseasIntercepts);
              addToast(count ? `已取消 ${count} 条拦截申请` : '所选运单没有可取消的待处理拦截申请', count ? 'success' : 'warning');
            }}
            getCancelableInterceptWaybillIds={() => getCancelableInterceptWaybillIds(pendingOverseasIntercepts)}
            getActiveInterceptWaybillIds={() => getActiveInterceptWaybillIds(pendingOverseasIntercepts)}
            addToast={addToast}
          />
        ) : currentTab === '贸易方式配置' || currentTab === '贸易方式校验规则查询' ? (
          <RuleConfigPage addToast={addToast} />
        ) : currentTab === '预留单' ? (
          <ReservedOrderPage addToast={addToast} waybills={waybills} />
        ) : currentTab === '海外中转单' ? (
          <OverseasTransitOrderPage addToast={addToast} openSplitReceivables={() => navigateToView('应收明细')} />
        ) : currentTab === '暂存管理' ? (
          <OverseasStorageInventoryPage addToast={addToast} />
        ) : currentTab === '拦截管理' ? (
          <OverseasWarehouseInterceptPage
            addToast={addToast}
            incomingRequests={pendingOverseasIntercepts}
            cancelWaybillIds={cancelInterceptWaybillIds}
            onCancelWaybillsHandled={() => setCancelInterceptWaybillIds([])}
            onOpenStorage={(storageNo) => {
              navigateToView('暂存管理');
              addToast(storageNo ? `已打开暂存单 ${storageNo}` : '已打开暂存管理', 'info');
            }}
          />
        ) : currentTab === '指令管理' ? (
          <InstructionManagementPage addToast={addToast} />
        ) : currentTab === '指令列表' ? (
          <InstructionListPage addToast={addToast} interceptRows={getInterceptInstructionRows(pendingOverseasIntercepts)} />
        ) : currentTab === '创建客户指令' ? (
          <CustomerInstructionCreatePage />
        ) : currentTab === '运单时效监控' ? (
          <OvertimeWaybillsPage />
        ) : currentTab === '提单' ? (
          <BillOfLadingPage addToast={addToast} submitAllExport={billExport.submit} waybills={waybills} />
        ) : currentTab === '快递单' ? (
          <ExpressOrderPage addToast={addToast} uparcelOrders={uparcelExpressOrders} />
        ) : currentTab === '快递账号' ? (
          <ExpressAccountPage settings={expressAccountSettings} onChange={updateExpressAccountSettings} />
        ) : currentTab === '应收明细' ? (
          <ReceivableDetailsPage addToast={addToast} target={expenseTarget} />
        ) : currentTab === '应收费用' ? (
          <ReceivableExpensesPage addToast={addToast} openBills={() => navigateToView('应收对账单')} />
        ) : currentTab === '应收对账单' ? (
          <ReceivableBillsPage addToast={addToast} />
        ) : currentTab === '附加费审核' ? (
          <SurchargeReviewPage addToast={addToast} openDetails={id => {
            setExpenseTarget(id);
            navigateToView('应收明细');
          }} />
        ) : currentTab === '货站' ? (
          <FreightStationsPage addToast={addToast} />
        ) : currentTab === '拖车费单价配置' ? (
          <TruckingPage addToast={addToast} />
        ) : currentTab === '附加费规则配置' ? (
          <SurchargeRulesPage addToast={addToast} />
        ) : currentTab === '仓库出货' ? (
          <WarehouseShipmentPage addToast={addToast} />
        ) : currentTab === '海外中转单管理' ? (
          <OverseasTransitPage addToast={addToast} initialView="list" />
        ) : currentTab === '中转出库' || currentTab === '仓库概览' || currentTab === '中转入库' ? (
          <WarehouseTransitOutPage addToast={addToast} />
        ) : currentTab === '意向客户' ? (
          <IntendedCustomerPage addToast={addToast} onStartOpening={startCustomerOpening} />
        ) : currentTab === '客户' ? (
          <CustomerManagementPage addToast={addToast} createSeed={customerCreateSeed} onCreateSeedHandled={() => setCustomerCreateSeed(null)} />
        ) : currentTab === '用户' ? (
          <UserManagementPage addToast={addToast} />
        ) : currentTab === '营销数据看板' ? (
          <MarketingDashboardPage addToast={addToast} />
        ) : (
          /* General Constant Parameter manager and settings views */
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {currentTab === '常量管理' && <DepartureAirportSettings />}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm max-w-4xl space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-150 pb-3">
                <Settings className="h-5 w-5 text-blue-600" />
                <h3 className="font-bold text-slate-800 text-sm">常量管理与计费系数</h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                本面板支持对集货货站、附加费收费比例、各渠道的基础费率系数（Volumetric Weight Factor）进行微调。数据修改成功后自动应用到“创建运单”核算中。
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <span className="font-semibold text-xs text-slate-700 block">空派重泡货界定参数</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">1 CBM = </span>
                    <input type="text" defaultValue="167 KGS" className="rounded border bg-white px-2 py-1 text-xs font-mono w-28 focus:outline-none focus:ring-1 focus:ring-blue-500" />
                    <span className="text-[10px] text-slate-400">（美东线专供）</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <span className="font-semibold text-xs text-slate-700 block">港口附加燃料附加费点数</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">加点比率 (FSC) </span>
                    <input type="text" defaultValue="14.22 %" className="rounded border bg-white px-2 py-1 text-xs font-mono w-28 focus:outline-none focus:ring-1 focus:ring-blue-500" />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button 
                  onClick={() => addToast('参数配置更新成功，系统缓存已洗牌', 'success')}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-all duration-150 shadow-md shadow-blue-100"
                >
                  保存参数
                </button>
              </div>
            </div>

            {/* Useful industrial documentation cards */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-5 max-w-4xl shadow-md flex items-center justify-between">
              <div className="space-y-1.5 max-w-lg">
                <span className="inline-block bg-blue-600 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">天图跨境安全须知</span>
                <h4 className="text-sm font-bold">跨境出口货物检验要素与反恐舱单申报要求</h4>
                <p className="text-[11px] text-slate-350 leading-relaxed">
                  凡属带电、带磁、液体粉末的亚马逊集港产品，务必在备注栏目详细注释MSDS和随航证书编号，否则可能会引起扣港清拆。
                </p>
              </div>
              <HelpCircle className="h-10 w-10 text-blue-500 opacity-60 hidden sm:block shrink-0 ml-4" />
            </div>
          </div>
        )}

        {/* Global Floating Footer Help Desk Info (Minimal, professional logistics footer) */}
        {currentTab !== '创建客户指令' && <div className="bg-white border-t border-slate-200 px-4 py-2 flex items-center justify-between text-[11px] text-slate-400 select-none">
          <div className="flex items-center gap-4">
            <span>天图通逊操作后台 v4.62 (高级版)</span>
            {['运单', '应收明细', '附加费审核', '附加费规则配置'].includes(currentTab) &&
              <SurchargeDemo waybills={waybills} addToast={addToast} />}
            <span>|</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
              全链路安全监控已就绪
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <Mail className="h-3 w-3" />
              support@tiantuexpress.com
            </span>
            <span className="flex items-center gap-1">
              <Phone className="h-3 w-3" />
              400-888-2026
            </span>
          </div>
        </div>}
      </div>


      {/* Floating active Create Waybill Modal Overlay */}
      {isCreateOpen && (
        <CreateModal 
          onClose={() => {
            setIsCreateOpen(false);
            addToast('已暂关闭运单申报对话框，您可以在主页随时点击“创建运单”重新调起。', 'info');
          }}
          onSave={(newWaybill) => {
            handleSaveWaybill(newWaybill);
            setIsCreateOpen(false);
          }}
          operatorName="天朗（付豪）"
          addToast={addToast}
          initialOrderType={modalOrderType}
        />
      )}

      {/* Toast alert managers */}
      <NotificationToast toasts={toasts} removeToast={removeToast} />

    </div>
  );
}
