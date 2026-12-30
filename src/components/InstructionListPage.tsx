import { CalendarDays, ChevronDown, Download, RotateCcw, Search, Settings2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { readPickupInstructions } from './pickupInstructionStore';
import InstructionDetailPage from './InstructionDetailPage';
import { getInstructionOperations } from './instructionOperationDisplay';
import { assignInstructionNumbers } from './instructionNumbers';
import { applyInstructionDetailOverrides } from './instructionDetailStore';
import { loadOverseasInventory } from './overseasStorageInventoryData';
import { getInstructionPalletLabel, withInstructionInventoryLink } from './instructionInventoryLinks';
import type { InstructionListRow as Row, InstructionListTab as Tab, InstructionStatus as Status } from './instructionListTypes';

import { applyInstructionRejection, rejectInstructions } from './instructionRejectionStore';

type Filters = {
  reconciliationStatus: string;
  instructionNo: string; waybill: string; palletLabel: string; shipment: string; reference: string; customer: string; salesman: string;
  merchandiser: string; warehouse: string; orderType: string; instructionType: string; dateFrom: string; dateTo: string;
};

const emptyFilters: Filters = { reconciliationStatus: '', instructionNo: '', waybill: '', palletLabel: '', shipment: '', reference: '', customer: '', salesman: '', merchandiser: '', warehouse: '', orderType: '', instructionType: '', dateFrom: '', dateTo: '' };

// Local fixtures mirror the two reference screenshots and keep the static GitHub Pages build usable without an API.
const rawRows: Row[] = [
  { id: '1', reconciliationStatus: '部分核销', tab: '待确认', waybill: 'USSZ202608160010', instructionNo: 'CI20260816212041676418', names: ['拍照5', '拍照4', '换单2'], created: '2026-08-16 21:20:41', updated: '2026-08-16 21:23:46', shipment: 'FBA19KBC16CK', reference: '-', status: '已处理', photo: '拍照5', customer: '郑志强', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '144', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 21:19:38' },
  { id: '2', reconciliationStatus: '已核销', tab: '待确认', waybill: 'USSZ202608160007', instructionNo: 'CI20260816204724154817', names: ['拍照4'], created: '2026-08-16 20:47:24', updated: '2026-08-17 12:14:31', shipment: 'FBA19ACB16CK', reference: '-', status: '待处理', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 18:49:46' },
  { id: '3', tab: '待确认', waybill: 'USSZ202608160008', instructionNo: 'CI20260816203326240194', names: ['拍照4'], created: '2026-08-16 20:33:26', updated: '2026-08-16 20:33:36', shipment: 'FBA19BBA16CK', reference: '-', status: '待处理', photo: '拍照4', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 20:24:17' },
  { id: '4', tab: '待确认', waybill: 'USSZ202608160008', instructionNo: 'CI20260816202855497409', names: ['拍照5'], created: '2026-08-16 20:28:56', updated: '2026-08-16 20:29:03', shipment: 'FBA19BBA16CK', reference: '-', status: '待处理', photo: '拍照5', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '56', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 20:24:17' },
  { id: '5', tab: '待确认', waybill: 'USSZ202608160008', instructionNo: 'CI20260816202623348225', names: ['拦截照片8.16'], created: '2026-08-16 20:26:23', updated: '2026-08-16 20:39:01', shipment: 'FBA19ABA16CK', reference: '-', status: '已处理', photo: '拦截照片8.16', customer: '郑志强', warehouse: 'AVP3', zip: '18424-9492', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '3.05', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 20:24:17' },
  { id: '6', tab: '待确认', waybill: 'USSZ202608160007', instructionNo: 'CI20260816193802324353', names: ['拦截照片8.16'], created: '2026-08-16 19:38:02', updated: '2026-08-16 19:38:12', shipment: 'FBA19ACB16CK', reference: '-', status: '待处理', customer: '郑志强', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '3', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 18:49:46' },
  { id: '7', tab: '待确认', waybill: 'USSZ202608160007', instructionNo: 'CI20260816195234275586', names: ['拦截照片8.16'], created: '2026-08-16 19:52:34', updated: '2026-08-16 19:52:43', shipment: 'FBA19ACB16CK', reference: '-', status: '待处理', customer: '郑志强', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '3', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 18:49:46' },
  { id: '8', tab: '待确认', waybill: 'USSZ202608160006', instructionNo: 'CI20260816184242053121', names: ['拦截照片8.16'], created: '2026-08-16 18:42:42', updated: '2026-08-16 19:39:40', shipment: 'FBA19AAB16CK', reference: '-', status: '已处理', photo: '拦截照片8.16', customer: '郑志强', warehouse: 'RDU2', zip: '27577', orderType: '沃尔玛', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '3', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 17:01:00' },
  { id: '9', tab: '待确认', waybill: 'USSZ202608160006', instructionNo: 'CI20260816184014763649', names: ['人工照片8.16'], created: '2026-08-16 18:41:04', updated: '2026-08-16 18:47:19', shipment: 'FBA19AAB16CK', reference: '-', status: '已处理', photo: '人工照片8.16', customer: '郑志强', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-16 17:01:00' },
  { id: '10', tab: '待确认', waybill: 'USSZ202608130006', instructionNo: 'CI202608161612771649', names: ['人工照片8.16'], created: '2026-08-16 16:16:12', updated: '2026-08-16 16:16:30', shipment: 'FBAFPXRWE32K', reference: 'ABCDEFG12345', status: '待处理', customer: '福奈测试客户', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '管理员', merchandiser: '天顺', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-13 16:18:01' },
  { id: '13', tab: '待确认', waybill: 'USSZ202608180013', instructionNo: 'CI20260818103028623540', names: ['拦截-退回仓库'], created: '2026-08-18 10:30:28', updated: '2026-08-18 10:31:12', shipment: 'FBA1INTERCEPT01', reference: 'INT-20260818-01', status: '待处理', customer: '郑志强', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '拦截', interceptReason: '客户取消订单，申请拦截并退回海外仓', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-18 10:15:06' },
  { id: '14', tab: '待确认', waybill: 'USSZ202608180014', instructionNo: 'CI20260818094516178205', names: ['销毁-整票销毁'], created: '2026-08-18 09:45:16', updated: '2026-08-18 09:48:36', shipment: 'FBA1DESTROY01', reference: 'DES-20260818-01', status: '待处理', customer: '福奈测试客户', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '销毁', destination: 'MW003', salesman: '管理员', merchandiser: '天顺', fee: '5', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-18 09:30:00' },
  { id: '11', tab: '已确认', waybill: 'USSZ202608120002', instructionNo: 'CI202608151005320118', names: ['贴标'], created: '2026-08-15 10:05:32', updated: '2026-08-15 10:20:01', shipment: 'FBA1CONF16CK', reference: '-', status: '已处理', photo: '贴标', customer: '深圳天图', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '12', packages: '2', weight: '20', volume: '0.0480', arrived: '是', overseasTime: '2026-08-15 09:58:10' },
  { id: '12', tab: '已推送海外仓', waybill: 'USSZ202608110001', instructionNo: 'CI202608141024190021', names: ['换单'], created: '2026-08-14 10:24:19', updated: '2026-08-14 10:40:18', shipment: 'FBA1ORDER16CK', reference: '-', status: '已处理', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '20', packages: '1', weight: '12', volume: '0.0250', arrived: '是', overseasTime: '2026-08-14 10:20:03' },

  // --- 已确认 ---
  { id: '15', tab: '已确认', waybill: 'USSZ202608120003', instructionNo: 'CI202608151130450102', names: ['贴标', '换单'], created: '2026-08-15 11:30:45', updated: '2026-08-15 11:45:20', shipment: 'FBA1CONF16CK02', reference: '-', status: '已处理', photo: '贴标', customer: '深圳天图', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '18', packages: '3', weight: '26', volume: '0.0720', arrived: '是', overseasTime: '2026-08-15 11:22:08' },
  { id: '16', tab: '已确认', waybill: 'USSZ202608120004', instructionNo: 'CI202608151402338719', names: ['换单'], created: '2026-08-15 14:02:33', updated: '2026-08-15 14:20:11', shipment: 'FBA1CONF16CK03', reference: '-', status: '已处理', photo: '换单', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW006', salesman: '公司', merchandiser: '天惠', fee: '20', packages: '2', weight: '18', volume: '0.0420', arrived: '是', overseasTime: '2026-08-15 13:50:44' },
  { id: '17', tab: '已确认', waybill: 'USSZ202608120005', instructionNo: 'CI202608160910156642', names: ['拍照4', '拍照5'], created: '2026-08-16 09:10:15', updated: '2026-08-16 09:35:02', shipment: 'FBA1CONF16CK04', reference: 'REF-CONF-0005', status: '已处理', photo: '拍照4', customer: '福奈测试客户', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '管理员', merchandiser: '天顺', fee: '96', packages: '4', weight: '52', volume: '0.1240', arrived: '是', overseasTime: '2026-08-16 08:55:30' },
  { id: '18', tab: '已完成', waybill: 'USSZ202608120006', instructionNo: 'CI202608161120337788', names: ['拦截-退回仓库'], created: '2026-08-16 11:20:33', updated: '2026-08-16 11:52:41', shipment: '-', reference: '-', status: '已处理', processingResult: '拦截失败', failureReason: '货物已完成出库，无法拦截', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW006', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-16 11:05:19' },

  // --- 已下单 ---
  { id: '19', tab: '已推送海外仓', waybill: 'USSZ202608110002', instructionNo: 'CI202608141210336655', names: ['换单'], created: '2026-08-14 12:10:33', updated: '2026-08-14 12:30:55', shipment: 'FBA1ORDER16CK02', reference: '-', status: '已处理', photo: '换单', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '20', packages: '1', weight: '12', volume: '0.0250', arrived: '是', overseasTime: '2026-08-14 12:02:19' },
  { id: '20', tab: '已推送海外仓', waybill: 'USSZ202608110003', instructionNo: 'CI202608141530276612', names: ['贴标', '拍照5'], created: '2026-08-14 15:30:27', updated: '2026-08-14 15:52:44', shipment: 'FBA1ORDER16CK03', reference: '-', status: '已处理', photo: '贴标', customer: '深圳天图', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '30', packages: '2', weight: '22', volume: '0.0560', arrived: '是', overseasTime: '2026-08-14 15:20:03' },
  { id: '21', tab: '已推送海外仓', waybill: 'USSZ202608110004', instructionNo: 'CI202608150945128803', names: ['不放货'], created: '2026-08-15 09:45:12', updated: '2026-08-15 10:05:38', shipment: '-', reference: '-', status: '已处理', customer: '福奈测试客户', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW003', salesman: '管理员', merchandiser: '天顺', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-15 09:30:41' },
  { id: '22', tab: '已完成', waybill: 'USSZ202608110005', instructionNo: 'CI202608151610447755', names: ['拦截-整票拦截'], created: '2026-08-15 16:10:44', updated: '2026-08-15 16:20:33', shipment: '-', reference: '-', status: '已处理', processingResult: '拦截成功', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW009', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-15 15:58:12' },

  // --- 转运中 ---
  { id: '23', tab: '处理中', waybill: 'USSZ202608090001', instructionNo: 'CI202608121045332201', names: ['发货'], created: '2026-08-12 10:45:33', updated: '2026-08-13 08:20:15', shipment: 'FBA1TRANS16CK1', reference: 'TR-20260812-01', status: '已处理', photo: '发货', customer: '深圳天图', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '150', packages: '5', weight: '68', volume: '0.1820', arrived: '是', overseasTime: '2026-08-12 10:30:22' },
  { id: '24', tab: '处理中', waybill: 'USSZ202608090002', instructionNo: 'CI202608121420556677', names: ['发货', '贴标'], created: '2026-08-12 14:20:55', updated: '2026-08-13 09:15:40', shipment: 'FBA1TRANS16CK2', reference: 'TR-20260812-02', status: '已处理', photo: '发货', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW006', salesman: '公司', merchandiser: '天惠', fee: '180', packages: '6', weight: '82', volume: '0.2160', arrived: '是', overseasTime: '2026-08-12 14:05:11' },
  { id: '25', tab: '处理中', waybill: 'USSZ202608090003', instructionNo: 'CI202608130910334488', names: ['发货'], created: '2026-08-13 09:10:33', updated: '2026-08-14 07:42:29', shipment: 'FBA1TRANS16CK3', reference: 'TR-20260813-01', status: '已处理', photo: '发货', customer: '福奈测试客户', warehouse: 'ABE3', zip: '18031-1536', orderType: '亚马逊', instructionType: '放货', destination: 'MW009', salesman: '管理员', merchandiser: '天顺', fee: '120', packages: '4', weight: '55', volume: '0.1430', arrived: '是', overseasTime: '2026-08-13 08:58:47' },
  // 拦截指令处理中：海外仓尚未回传拦截结果
  { id: '35', tab: '处理中', waybill: 'USSZ202608090004', instructionNo: 'CI202608131520117799', names: ['拦截-退回仓库'], created: '2026-08-13 15:20:11', updated: '2026-08-14 09:05:22', shipment: '-', reference: '-', status: '已处理', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-13 15:05:48' },

  // --- 签收 ---
  { id: '26', tab: '已完成', waybill: 'USSZ202608050001', instructionNo: 'CI202608080930112233', names: ['发货'], created: '2026-08-08 09:30:11', updated: '2026-08-11 16:05:33', shipment: 'FBA1SIGN16CK01', reference: 'SG-20260808-01', status: '已处理', photo: '发货', customer: '深圳天图', warehouse: 'FTW1', zip: '75241-7203', orderType: '亚马逊', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '160', packages: '5', weight: '70', volume: '0.1860', arrived: '是', overseasTime: '2026-08-08 09:15:02' },
  { id: '27', tab: '已完成', waybill: 'USSZ202608050002', instructionNo: 'CI202608081510445566', names: ['换单'], created: '2026-08-08 15:10:44', updated: '2026-08-12 10:22:18', shipment: 'FBA1SIGN16CK02', reference: 'SG-20260808-02', status: '已处理', photo: '换单', customer: '郑志强', warehouse: 'RDU4', zip: '28303', orderType: '沃尔玛', instructionType: '放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '24', packages: '2', weight: '24', volume: '0.0620', arrived: '是', overseasTime: '2026-08-08 14:55:30' },

  // --- 取消 ---
  { id: '28', tab: '取消', waybill: 'USSZ202608070001', instructionNo: 'CI202608101020304050', names: ['拦截-退回仓库'], created: '2026-08-10 10:20:30', updated: '2026-08-10 11:05:12', shipment: '-', reference: '-', status: '已取消', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-10 10:05:44' },
  { id: '29', tab: '取消', waybill: 'USSZ202608070002', instructionNo: 'CI202608101430556677', names: ['换单'], created: '2026-08-10 14:30:55', updated: '2026-08-10 15:12:08', shipment: '-', reference: '-', status: '已取消', customer: '福奈测试客户', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW003', salesman: '管理员', merchandiser: '天顺', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-10 14:18:20' },
  { id: '30', tab: '取消', waybill: 'USSZ202608070003', instructionNo: 'CI202608110910223344', names: ['销毁-整票销毁'], created: '2026-08-11 09:10:22', updated: '2026-08-11 09:40:50', shipment: '-', reference: '-', status: '已取消', customer: '深圳天图', warehouse: '-', zip: '-', orderType: '-', instructionType: '销毁', destination: 'MW006', salesman: '公司', merchandiser: '天惠', fee: '5', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-11 08:55:10' },
  { id: '31', tab: '取消', waybill: 'USSZ202608070004', instructionNo: 'CI202608111610556699', names: ['拍照5'], created: '2026-08-11 16:10:55', updated: '2026-08-11 16:48:03', shipment: '-', reference: '-', status: '已取消', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '56', packages: '1', weight: '15', volume: '0.0358', arrived: '否', overseasTime: '-' },

  // --- 已完成 · 拦截指令海外仓回传结果 ---
  { id: '36', tab: '已完成', waybill: 'USSZ202608040001', instructionNo: 'CI202608071015223344', names: ['拦截-整票拦截'], created: '2026-08-07 10:15:22', updated: '2026-08-07 14:38:09', shipment: '-', reference: '-', status: '已处理', processingResult: '拦截失败', failureReason: '货物已交接承运商，海外仓无法追回', customer: '福奈测试客户', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW006', salesman: '管理员', merchandiser: '天顺', fee: '8', packages: '3', weight: '42', volume: '0.0960', arrived: '是', overseasTime: '2026-08-07 09:58:31' },
  { id: '37', tab: '已完成', waybill: 'USSZ202608040002', instructionNo: 'CI202608071430551122', names: ['拦截-退回仓库'], created: '2026-08-07 14:30:55', updated: '2026-08-08 09:12:40', shipment: '-', reference: '-', status: '已处理', processingResult: '拦截成功', customer: '深圳天图', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW009', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '1', weight: '14', volume: '0.0320', arrived: '是', overseasTime: '2026-08-07 14:15:18' },

  // --- 驳回 ---
  { id: '32', tab: '驳回', waybill: 'USSZ202608060001', instructionNo: 'CI202608091030445511', names: ['拦截-退回仓库'], created: '2026-08-09 10:30:44', updated: '2026-08-09 15:20:18', shipment: '-', reference: '-', status: '已驳回', customer: '郑志强', warehouse: '-', zip: '-', orderType: '-', instructionType: '拦截', destination: 'MW003', salesman: '公司', merchandiser: '天惠', fee: '8', packages: '2', weight: '28', volume: '0.0640', arrived: '是', overseasTime: '2026-08-09 10:15:02' },
  { id: '33', tab: '驳回', waybill: 'USSZ202608060002', instructionNo: 'CI202608091425336622', names: ['不放货'], created: '2026-08-09 14:25:33', updated: '2026-08-10 09:12:47', shipment: '-', reference: '-', status: '已驳回', customer: '福奈测试客户', warehouse: '-', zip: '-', orderType: '-', instructionType: '不放货', destination: 'MW006', salesman: '管理员', merchandiser: '天顺', fee: '48', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-09 14:10:21' },
  { id: '34', tab: '驳回', waybill: 'USSZ202608060003', instructionNo: 'CI202608101615227733', names: ['销毁-整票销毁'], created: '2026-08-10 16:15:22', updated: '2026-08-11 11:38:05', shipment: '-', reference: '-', status: '已驳回', customer: '深圳天图', warehouse: '-', zip: '-', orderType: '-', instructionType: '销毁', destination: 'MW009', salesman: '公司', merchandiser: '天惠', fee: '5', packages: '1', weight: '15', volume: '0.0358', arrived: '是', overseasTime: '2026-08-10 16:02:39' },
];

// 仅“放货”需要在创建页填写收件地址；其它指令类型不产生地址/货件标识字段。
const rows: Row[] = rawRows.map((row) => {
  const linked = withInstructionInventoryLink(row);
  if (row.instructionType === '放货') return linked;
  return {
    ...linked,
    shipment: '-',
    reference: '-',
    warehouse: '-',
    zip: '-',
    orderType: '-',
  };
});

const pickupRows = (): Row[] => readPickupInstructions().map((pickup) => ({
  id: pickup.id,
  tab: '待确认',
  waybill: pickup.waybill,
  instructionNo: pickup.instructionNo,
  palletLabel: pickup.palletLabel,
  names: ['自提'],
  created: pickup.createdAt,
  updated: pickup.createdAt,
  shipment: '-',
  reference: '-',
  status: '待处理',
  customer: pickup.customer,
  warehouse: '-',
  zip: '-',
  orderType: '-',
  instructionType: '自提',
  expectedPickupTime: pickup.expectedPickupTime.replace('T', ' '),
  pickupContact: pickup.pickupContact,
  pickupPhone: pickup.pickupPhone,
  destination: '-',
  salesman: '-',
  merchandiser: '-',
  fee: '-',
  packages: String(pickup.boxes),
  weight: '-',
  volume: '-',
  arrived: '是',
  overseasTime: '-',
}));

// 计数直接由数据算出，避免写死的数字与列表实际条数不一致。
const tabKeys: Tab[] = ['待确认', '已确认', '已推送海外仓', '处理中', '已完成', '驳回', '取消', '全部'];
const inputClass = 'h-8 min-w-0 flex-1 rounded border border-[#dfe5ee] bg-white px-2 text-xs text-slate-700 outline-none placeholder:text-slate-300 focus:border-[#0759b6] focus:ring-1 focus:ring-[#0759b6]';

// Non-intercept fixtures have no finance callback. Keep their demo balances independent of workflow status.
function reconciliation(row: Row) {
  return row.reconciliationStatus ?? (Number(row.fee) > 0 ? '待核销' : '已核销');
}

const getProcessingResult = (row: Row) => row.status === '已处理' ? '已处理' : '';
const getRowBackground = (checked: boolean): string => checked ? 'bg-[#f0f6ff]' : 'bg-white';


function Filter({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-w-0 items-center gap-2"><span className="shrink-0 text-xs font-semibold text-slate-700">{label}</span><span className="relative flex min-w-0 flex-1">{children}</span></label>;
}
function Select({ value, onChange, placeholder, options }: { value: string; onChange: (value: string) => void; placeholder: string; options: string[] }) {
  return <><select className={`${inputClass} appearance-none pr-7`} value={value} onChange={(event) => onChange(event.target.value)}><option value="">{placeholder}</option>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 text-slate-400" /></>;
}

export default function InstructionListPage({ addToast, interceptRows = [] }: { addToast?: (text: string, type?: 'success' | 'info' | 'warning') => void; interceptRows?: Row[] }) {
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [tab, setTab] = useState<Tab>('待确认');
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(true);
  const [data, setData] = useState(() => {
    const inventory = loadOverseasInventory().records;
    return [...assignInstructionNumbers([...pickupRows(), ...rows]), ...interceptRows].map((row) => applyInstructionDetailOverrides({ ...row,
      palletLabel: getInstructionPalletLabel(row, inventory),
    })).map(applyInstructionRejection);
  });
  const [rejectIds, setRejectIds] = useState<string[]>([]);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState('');
  const rejectTrigger = useRef<HTMLButtonElement>(null);
  const rejectDialog = useRef<HTMLFormElement>(null);
  const showRejectionReason = tab === '驳回' || tab === '全部';
  useEffect(() => {
    if (!rejectIds.length) return;
    const previous = document.activeElement as HTMLElement | null;
    rejectDialog.current?.querySelector('textarea')?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [rejectIds]);
  const openRejection = () => {
    const ids = visible.filter(row => row.tab === '待确认' && selected.includes(row.id)).map(row => row.id);
    if (!ids.length) { addToast?.('请先勾选需要驳回的指令', 'warning'); return; }
    setRejectionReason(''); setRejectionError(''); setRejectIds(ids);
  };
  const confirmRejection = () => {
    if (!rejectionReason.trim()) { setRejectionError('请填写驳回原因'); return; }
    try {
      const rejected = rejectInstructions(data.filter(row => rejectIds.includes(row.id)), rejectionReason);
      const patches = new Map(rejected.map(row => [row.id, row]));
      setData(current => current.map(row => patches.get(row.id) || row));
      setSelected([]); setRejectIds([]); setTab('驳回');
      addToast?.('已驳回 ' + rejected.length + ' 条指令', 'success');
    } catch { setRejectionError('驳回失败，请检查本地存储是否可用后重试'); }
  };
  const [detailRowId, setDetailRowId] = useState<string | null>(null);
  const detailRow = data.find(row => row.id === detailRowId);
  const tabs = tabKeys.map((key) => ({ key, count: key === '全部' ? data.length : data.filter((row) => row.tab === key).length }));
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const visible = useMemo(() => data.filter((row) => {
    const includes = (source: string, filter: string) => !filter || source.toLowerCase().includes(filter.trim().toLowerCase());
    const inDate = (!applied.dateFrom || row.created.slice(0, 10) >= applied.dateFrom) && (!applied.dateTo || row.created.slice(0, 10) <= applied.dateTo);
    return (tab === '全部' || row.tab === tab) && includes(row.instructionNo, applied.instructionNo) && includes(row.waybill, applied.waybill) && includes(row.palletLabel || '', applied.palletLabel) && includes(row.shipment, applied.shipment) && includes(row.reference, applied.reference) && includes(row.customer, applied.customer) && includes(row.salesman, applied.salesman) && includes(row.merchandiser, applied.merchandiser) && includes(row.warehouse, applied.warehouse) && (!applied.orderType || row.orderType === applied.orderType) && (!applied.instructionType || row.instructionType === applied.instructionType) && inDate
      && (!applied.reconciliationStatus || reconciliation(row) === applied.reconciliationStatus);
  }), [applied, data, tab]);
  const allSelected = visible.length > 0 && visible.every((row) => selected.includes(row.id));
  const applyQuery = () => { setApplied(draft); setSelected([]); addToast?.('已按筛选条件查询', 'success'); };
  const reset = () => { setDraft(emptyFilters); setApplied(emptyFilters); setSelected([]); addToast?.('筛选条件已重置', 'info'); };
  const toggleAll = () => setSelected((current) => allSelected ? current.filter((id) => !visible.some((row) => row.id === id)) : Array.from(new Set([...current, ...visible.map((row) => row.id)])));
  const updateWorkflow = (from: Tab, target: Tab, message: string, status?: Status) => {
    if (tab !== from) return;
    const picked = new Set(visible.filter((row) => row.tab === from && selected.includes(row.id)).map((row) => row.id));
    if (!picked.size) { addToast?.('请先勾选需要处理的指令', 'warning'); return; }
    const updated = new Date().toLocaleString('sv-SE');
    setData((current) => current.map((row) => picked.has(row.id) ? { ...row, tab: target, status: status || row.status, updated } : row));
    addToast?.(message.replace('{count}', String(picked.size)), 'success'); setSelected([]);
  };
  const exportRows = () => {
    const picked = selected.length ? visible.filter((row) => selected.includes(row.id)) : visible;
    const csv = [['运单号', '指令单号', '驳回原因', '托盘标签', '指令名称', '创建时间', '指令处理状态', '核销状态', '处理结果', '客户简称', '仓库代码', '运单类型', '下单类型'].join(','), ...picked.map((row) => [row.waybill, row.instructionNo, row.rejectionReason || '', row.palletLabel || '', row.names.join(' / '), row.created, row.status, reconciliation(row), getProcessingResult(row), row.customer, row.warehouse, row.orderType, row.instructionType].map((value) => `"${value.replace(/"/g, '""')}"`).join(','))].join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })); link.download = '指令列表.csv'; link.click(); addToast?.(`已导出 ${picked.length} 条指令`, 'success');
  };

  return <main aria-label="指令列表" className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f4f6fa] p-3 text-slate-700">
    <section className="shrink-0 rounded border border-[#e7ebf1] bg-white px-3 py-3 shadow-sm">
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 xl:grid-cols-4">
        <Filter label="指令单号"><input className={inputClass} value={draft.instructionNo} onChange={(event) => setFilter('instructionNo', event.target.value)} placeholder="支持批量搜索" /></Filter>
        <Filter label="运单号"><input className={inputClass} value={draft.waybill} onChange={(event) => setFilter('waybill', event.target.value)} placeholder="支持批量搜索" /></Filter>
        <Filter label="Shipment ID"><input className={inputClass} value={draft.shipment} onChange={(event) => setFilter('shipment', event.target.value)} placeholder="支持批量搜索" /></Filter>
        <Filter label="Reference ID"><input className={inputClass} value={draft.reference} onChange={(event) => setFilter('reference', event.target.value)} placeholder="支持批量搜索" /></Filter>
        {expanded && <>
          <Filter label="客户简称"><input className={inputClass} value={draft.customer} onChange={(event) => setFilter('customer', event.target.value)} placeholder="客户简称" /></Filter>
          <Filter label="业务员"><Select value={draft.salesman} onChange={(value) => setFilter('salesman', value)} placeholder="请选择" options={['公司', '管理员']} /></Filter>
          <Filter label="跟单代表"><input className={inputClass} value={draft.merchandiser} onChange={(event) => setFilter('merchandiser', event.target.value)} placeholder="跟单代表" /></Filter>
          <Filter label="仓库代码"><input className={inputClass} value={draft.warehouse} onChange={(event) => setFilter('warehouse', event.target.value)} placeholder="仓库代码" /></Filter>
          <Filter label="运单类型"><Select value={draft.orderType} onChange={(value) => setFilter('orderType', value)} placeholder="运单类型" options={['亚马逊', '沃尔玛']} /></Filter>
          <Filter label="下单类型"><Select value={draft.instructionType} onChange={(value) => setFilter('instructionType', value)} placeholder="下单类型" options={['放货', '不放货', '拦截', '销毁']} /></Filter>
          <Filter label="核销状态"><Select value={draft.reconciliationStatus} onChange={value => setFilter('reconciliationStatus', value)} placeholder="全部状态" options={['待核销', '部分核销', '已核销']} /></Filter>
          <Filter label="入仓时间"><span className="flex h-8 min-w-0 flex-1 items-center gap-1 rounded border border-[#dfe5ee] px-2"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-300" /><input aria-label="开始日期" className="min-w-0 flex-1 text-center text-xs outline-none placeholder:text-slate-300" value={draft.dateFrom} onChange={(event) => setFilter('dateFrom', event.target.value)} placeholder="开始日期" /><span className="text-slate-400">-</span><input aria-label="结束日期" className="min-w-0 flex-1 text-center text-xs outline-none placeholder:text-slate-300" value={draft.dateTo} onChange={(event) => setFilter('dateTo', event.target.value)} placeholder="结束日期" /></span></Filter>

        </>}
      </div>
      <div className="mt-3 flex items-center gap-3"><button type="button" onClick={applyQuery} className="inline-flex h-8 w-[138px] items-center justify-center gap-1.5 rounded bg-[#0759b6] text-xs font-semibold text-white hover:bg-[#00479a]"><Search className="h-3.5 w-3.5" />查询</button><button type="button" onClick={reset} className="inline-flex h-8 w-[138px] items-center justify-center gap-1.5 rounded border border-[#dfe5ee] bg-white text-xs font-semibold text-slate-600"><RotateCcw className="h-3.5 w-3.5" />重置</button><button type="button" onClick={() => setExpanded((value) => !value)} className="inline-flex h-8 w-[138px] items-center justify-center gap-1.5 rounded border border-[#dfe5ee] bg-white text-xs font-semibold text-slate-600"><ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />{expanded ? '收起' : '展开'}</button></div>
    </section>
    <section className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-[#e7ebf1] bg-white shadow-sm">
      <div className="flex shrink-0 items-end gap-6 border-b border-[#dfe5ee] px-3 pt-2">{tabs.map((item) => <button key={item.key} type="button" onClick={() => { setTab(item.key); setSelected([]); }} className={`relative h-8 whitespace-nowrap text-xs font-medium ${tab === item.key ? 'text-[#0759b6]' : 'text-slate-600'}`}>{item.key}({item.count}){tab === item.key && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[#0759b6]" />}</button>)}</div>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#edf0f4] px-3"><div className="flex items-center gap-3">{tab === '待确认' && <><button type="button" onClick={() => updateWorkflow('待确认', '已确认', '已批量审批通过 {count} 条指令')} className="h-7 rounded bg-[#0759b6] px-4 text-xs font-semibold text-white">批量审批</button><button type="button" ref={rejectTrigger} onClick={openRejection} className="h-7 rounded bg-[#0759b6] px-4 text-xs font-semibold text-white">驳回</button><button type="button" onClick={() => updateWorkflow('待确认', '已确认', '已确认 {count} 条指令')} className="h-7 rounded bg-[#0759b6] px-4 text-xs font-semibold text-white">已确认</button></>}{tab === '已确认' && <><button type="button" onClick={() => updateWorkflow('已确认', '取消', '已取消 {count} 条下单指令', '已取消')} className="h-7 rounded bg-[#0759b6] px-4 text-xs font-semibold text-white">取消下单</button><button type="button" onClick={() => updateWorkflow('已确认', '已推送海外仓', '已确定下单 {count} 条指令', '待处理')} className="h-7 rounded bg-[#0759b6] px-4 text-xs font-semibold text-white">确定下单</button></>}<button type="button" onClick={exportRows} className="inline-flex h-7 items-center gap-1 rounded border border-[#dfe5ee] bg-white px-4 text-xs font-semibold text-slate-600"><Download className="h-3.5 w-3.5" />导出</button><button type="button" onClick={() => addToast?.('当前列表暂无新的操作日志', 'info')} className="h-7 rounded border border-[#dfe5ee] bg-white px-4 text-xs font-semibold text-slate-600">查看日志</button></div><button type="button" aria-label="列表设置" onClick={() => addToast?.('列表支持横向滚动查看全部字段', 'info')} className="flex h-7 w-7 items-center justify-center rounded bg-[#0759b6] text-white"><Settings2 className="h-3.5 w-3.5" /></button></div>
      <div className="min-h-0 flex-1 overflow-auto"><table className={(showRejectionReason ? 'w-[3648px] min-w-[3648px]' : 'w-[3368px] min-w-[3368px]') + ' table-fixed border-collapse text-[11px] text-slate-600'}><thead className="sticky top-0 z-20 bg-[#f7f9fc]"><tr className="h-8"><th className="sticky left-0 z-30 w-10 border border-[#e5e9ef] bg-[#f7f9fc] text-center"><input aria-label="全选" type="checkbox" checked={allSelected} onChange={toggleAll} className="h-3.5 w-3.5 accent-[#0759b6]" /></th><th className="sticky left-10 z-30 w-32 border border-[#e5e9ef] bg-[#f7f9fc] text-center">客户简称</th><th className="sticky left-[168px] z-30 w-40 border border-[#e5e9ef] bg-[#f7f9fc] text-center">运单号</th><th className="sticky left-[328px] z-30 w-64 border border-[#e5e9ef] bg-[#f7f9fc] text-center shadow-[5px_0_8px_-7px_rgba(15,23,42,0.55)]">指令单号</th>{showRejectionReason && <th className="w-[280px] border border-[#e5e9ef] px-3 text-left font-semibold">驳回原因</th>}{['运单类型', '下单类型', '货箱选择方式', '指令数量', '指令', '核销状态', 'Shipment ID', 'Reference ID', '仓库代码', '邮编', '预计提货时间', '目的地', '发货件数', '重量', '方数', '转单号', '入仓时间（海外仓）', '业务员', '跟单员', '创建时间'].map((head) => <th key={head} className={(head === '指令' ? 'w-80' : head === '指令数量' ? 'w-24' : head === '转单号' ? 'w-48' : 'w-32') + ' border border-[#e5e9ef] px-2 text-center font-semibold'}>{head}</th>)}</tr></thead><tbody>{visible.map((row) => { const checked = selected.includes(row.id); const operations = getInstructionOperations(row); const doneCount = operations.filter(operation => operation.done).length; return <tr key={row.id} className={`h-[80px] ${getRowBackground(checked)}`}><td className="sticky left-0 z-10 border border-[#eef1f5] bg-inherit text-center"><input aria-label={`选择${row.instructionNo}`} type="checkbox" checked={checked} onChange={() => setSelected((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])} className="h-3.5 w-3.5 accent-[#0759b6]" /></td><td className="sticky left-10 z-10 border border-[#eef1f5] bg-inherit px-2 text-center whitespace-nowrap">{row.customer}</td><td className="sticky left-[168px] z-10 border border-[#eef1f5] bg-inherit px-2 text-center whitespace-nowrap">{row.waybill}</td><td className="sticky left-[328px] z-10 border border-[#eef1f5] bg-inherit px-2 text-center text-[#3885d6] shadow-[5px_0_8px_-7px_rgba(15,23,42,0.55)]"><button type="button" onClick={() => setDetailRowId(row.id)} aria-haspopup="dialog" className="whitespace-nowrap hover:underline">{row.instructionNo}</button></td>{showRejectionReason && <td className="border border-[#eef1f5] px-3 py-2 text-left whitespace-pre-wrap break-words text-rose-600">{row.tab === '驳回' ? row.rejectionReason || '—' : '—'}</td>}<td className="border border-[#eef1f5] px-2 text-center">{row.orderType}</td><td className="border border-[#eef1f5] px-2 text-center">{row.instructionType}</td><td className="border border-[#eef1f5] px-2 text-center">{row.boxSelectionMode||'随机'}</td><td className="border border-[#eef1f5] px-2 text-center font-semibold" aria-label={`指令数量 ${doneCount}/${operations.length}`}>{doneCount}/{operations.length}</td><td className="border border-[#eef1f5] px-2 py-2 text-left"><div className="space-y-1">{operations.map(operation => <div key={operation.id} className={`instruction-operation-line flex items-start gap-1.5 leading-5 ${operation.done ? 'text-[#67c23a]' : 'text-[#e6a23c]'}`}><span className={`shrink-0 rounded-full px-1.5 text-[10px] ${operation.done ? 'bg-[#f0f9eb]' : 'bg-[#fdf6ec]'}`}>{operation.done ? '已处理' : '待处理'}</span><span>{operation.description}</span></div>)}{!operations.length&&<span className="text-slate-400">—</span>}</div></td><td className="border border-[#eef1f5] px-2 text-center">
        <span className={`mc-reconciliation-status mc-reconciliation-${reconciliation(row)}`}>{reconciliation(row)}</span>
      </td><td className="border border-[#eef1f5] px-2 text-center whitespace-nowrap">{row.shipment}</td><td className="border border-[#eef1f5] px-2 text-center">{row.reference}</td><td className="border border-[#eef1f5] px-2 text-center">{row.warehouse}</td><td className="border border-[#eef1f5] px-2 text-center whitespace-nowrap">{row.zip}</td><td className="border border-[#eef1f5] px-2 text-center whitespace-nowrap">{row.instructionType === '自提' ? row.expectedPickupTime || '' : ''}</td><td className="border border-[#eef1f5] px-2 text-center">{row.destination}</td><td className="border border-[#eef1f5] px-2 text-center">{row.packages}</td><td className="border border-[#eef1f5] px-2 text-center">{row.weight}</td><td className="border border-[#eef1f5] px-2 text-center">{row.volume}</td><td className="border border-[#eef1f5] px-2 py-2 text-center break-all">{row.transferNumbers?.at(-1)||'—'}</td><td className="border border-[#eef1f5] px-2 text-center whitespace-nowrap">{row.overseasTime}</td><td className="border border-[#eef1f5] px-2 text-center">{row.salesman}</td><td className="border border-[#eef1f5] px-2 text-center">{row.merchandiser}</td><td className="border border-[#eef1f5] px-2 text-center whitespace-nowrap">{row.created}</td></tr>; })}{visible.length === 0 && <tr><td colSpan={showRejectionReason ? 25 : 24} className="h-48 border border-[#eef1f5] text-center text-slate-400">暂无符合筛选条件的指令数据</td></tr>}</tbody></table></div>
      <footer className="flex h-10 shrink-0 items-center justify-end gap-4 border-t border-[#edf0f4] px-4 text-xs text-slate-500"><span>共 {visible.length} 条</span><select aria-label="每页条数" className="h-6 rounded border border-slate-200 bg-white px-2 text-xs"><option>100条/页</option></select><button type="button">‹</button><span className="text-[#0759b6]">1</span><button type="button">›</button><span>前往</span><input aria-label="页码" className="h-6 w-9 rounded border border-slate-200 text-center text-xs" value="1" readOnly /><span>页</span></footer>
    </section>
    {rejectIds.length > 0 && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <form ref={rejectDialog} role="dialog" aria-modal="true" aria-labelledby="reject-instruction-title" className="w-full max-w-lg rounded-lg bg-white shadow-xl"
        onSubmit={event => { event.preventDefault(); confirmRejection(); }}
        onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); setRejectIds([]); }
          if (event.key === 'Tab') {
            const controls = Array.from((event.currentTarget as HTMLFormElement).querySelectorAll<HTMLElement>('textarea, button'));
            const first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }
        }}>
        <div className="border-b border-slate-200 px-5 py-4"><h2 id="reject-instruction-title" className="text-sm font-semibold text-slate-900">驳回指令</h2><p className="mt-1 text-xs text-slate-500">已选择 {rejectIds.length} 条指令，填写原因后确认驳回。</p></div>
        <div className="px-5 py-4"><label htmlFor="instruction-rejection-reason" className="text-xs font-medium"><span className="mr-1 text-red-500">*</span>驳回原因</label>
          <textarea id="instruction-rejection-reason" value={rejectionReason} maxLength={500} aria-required="true" aria-invalid={!!rejectionError} aria-describedby="instruction-rejection-help" rows={4} placeholder="请填写驳回原因" className="mt-2 w-full resize-y rounded border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600" onChange={event => { setRejectionReason(event.target.value); setRejectionError(''); }} />
          <div className="mt-1 flex justify-between text-xs"><span id="instruction-rejection-help" role="alert" className="text-red-600">{rejectionError}</span><span className="text-slate-400">{rejectionReason.length}/500</span></div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3"><button type="button" onClick={() => setRejectIds([])} className="rounded border border-slate-300 px-4 py-2 text-xs">取消</button><button type="submit" className="rounded bg-[#0759b6] px-4 py-2 text-xs font-semibold text-white">确认驳回</button></div>
      </form>
    </div>}
    {detailRow && <InstructionDetailPage row={detailRow} onClose={() => setDetailRowId(null)} onUpdate={patch => setData(current => current.map(row => row.id === detailRow.id ? {...row,...patch} : row))} />}
  </main>;
}
