// ==================== DataService.js ====================
// 小米商标管理系统 - 前端数据层
// 基于 localStorage 的完整 CRUD 数据服务
// 技术栈：Vanilla JavaScript，零依赖

const DataService = (function() {
  'use strict';

  // ==================== 配置常量 ====================
  const STORAGE_KEYS = {
    VERSION: 'tm_data_version',
    CASES: 'tm_data_cases',
    SEAL_REQUESTS: 'tm_seal_requests',
    CASE_COPIES: 'tm_case_copies',
    BRANDS: 'tm_data_brands',
    BRAND_AUTHORIZATIONS: 'tm_brand_authorizations',
    TODOS: 'tm_data_todos',
    FEES: 'tm_data_fees',
    FEE_APPS: 'tm_data_fee_apps',
    REPORTS: 'tm_reports',
    LAW_FIRMS: 'tm_data_law_firms',
    STAFF: 'tm_data_staff',
    MONITOR_TASKS: 'tm_data_monitor_tasks',
    MONITOR_RESULTS: 'tm_data_monitor_results',
    NOTIFICATIONS: 'tm_data_notifications',
    ACTIVITIES: 'tm_data_activities',
    USER_PREFS: 'tm_data_user_prefs',
    DRAFTS: 'tm_drafts'
  };

  const CURRENT_VERSION = '2.5';
  const CURRENT_USER = Object.freeze({ id: 'zhang', name: 'Missy' });
  const DEMO_FIRM_USER = Object.freeze({ id: 'wu-firm', name: '吴律所', firmId: 'jincheng' });
  const DEMO_ROLE_KEY = 'tm_demo_role';

  function getDemoActor() {
    try {
      if (sessionStorage.getItem(DEMO_ROLE_KEY) === 'firm') return DEMO_FIRM_USER;
    } catch {}
    return CURRENT_USER;
  }

  function setDemoRole(role) {
    if (role !== 'legal' && role !== 'firm') return false;
    try {
      sessionStorage.setItem(DEMO_ROLE_KEY, role);
      return true;
    } catch { return false; }
  }
  const STAFF_ROLES = Object.freeze({
    legal_manager: { name: '高级法务经理', kind: 'internal', scope: '全部案卷', description: '统筹商标案件和律所协作。', permissions: [['案件管理', '建案、分派与复核'], ['律所协作', '审阅回传材料'], ['费用中心', '提交及部门审批'], ['决策与报告', '查看及生成报告']] },
    legal: { name: '法务专员', kind: 'internal', scope: '本部门案卷', description: '办理日常案件与证据材料。', permissions: [['案件管理', '办理本部门案卷'], ['律所协作', '查阅回传材料'], ['费用中心', '提交费用申请']] },
    process: { name: '流程专员', kind: 'internal', scope: '本部门案卷', description: '跟进期限、待办与文件归档。', permissions: [['案件管理', '查看本部门案卷'], ['待办事项', '跟进期限及记录进度'], ['案卷材料', '整理及归档材料']] },
    director: { name: '部门总监', kind: 'internal', scope: '本部门及下属案卷', description: '跟进团队进度与部门审批。', permissions: [['案件管理', '复核部门案卷'], ['费用中心', '部门审批'], ['决策与报告', '查看部门报表']] },
    brand: { name: '品牌经理', kind: 'internal', scope: '负责品牌的案卷', description: '维护关联品牌与风险预警。', permissions: [['品牌管理', '维护品牌资料'], ['监测中心', '复核品牌预警'], ['检索案卷', '检索负责品牌的案卷']] },
    finance: { name: '费用审核', kind: 'internal', scope: '待审核的费用记录', description: '核对账单与费用明细。', permissions: [['费用中心', '审核费用申请及核对账单'], ['报告中心', '查看费用报告']] },
    admin: { name: '系统管理员', kind: 'internal', scope: '全部演示数据', description: '维护演示工作区的账号与角色。', permissions: [['账号与权限', '查阅账号及角色目录'], ['员工管理', '维护员工角色'], ['工作区', '查阅所有模块']] },
    external: { name: '外部律所', kind: 'external', scope: '被委托的案卷', description: '处理委托案卷并回传代理材料。', permissions: [['律所协作', '回传委托材料'], ['案卷详情', '查阅受委托案卷']] }
  });
  const STAFF_DEMO = [
    ['zhang', 'Missy', '知识产权部', 'legal_manager'],
    ['li', '李流程', '流程管理部', 'process'],
    ['wang', '王流程', '流程管理部', 'process'],
    ['zhao', '赵法务', '知识产权部', 'legal'],
    ['sun', '孙流程', '流程管理部', 'process'],
    ['qian', '钱经理', '品牌管理部', 'brand'],
    ['zhou', '周财务', '财务部', 'finance'],
    ['wu-firm', '吴律所', '金诚律师事务所', 'external'],
    ['zheng', '郑实习', '知识产权部', 'legal', 'disabled'],
    ['chen', '陈流程', '流程管理部', 'process', 'disabled']
  ];

  function getStaff() {
    const stored = storageGet(STORAGE_KEYS.STAFF);
    return Array.isArray(stored) ? stored : STAFF_DEMO.map(([id, name, department, roleId, status = 'active']) => ({
      id, name, department, roleId, kind: STAFF_ROLES[roleId].kind, status
    }));
  }

  function setStaffRole(id, roleId, previousRoleId) {
    const role = Object.hasOwn(STAFF_ROLES, roleId) && STAFF_ROLES[roleId];
    const staff = getStaff();
    const index = staff.findIndex(employee => employee.id === id);
    const current = staff[index];
    if (!current || !role || role.kind !== current.kind || current.roleId !== previousRoleId) return null;
    if (current.roleId === roleId) return current;
    staff[index] = {
      ...current, roleId,
      roleChange: { previousRoleId, changedAt: new Date().toISOString(), actor: CURRENT_USER.name }
    };
    return setEntity(STORAGE_KEYS.STAFF, staff) ? staff[index] : null;
  }

  const SAMPLE_APPLICATION_NUMBERS = {
    'TM-2026-0042': '20260115001',
    'TM-2026-0031': '20251110002',
    'TM-2026-0056': '20260320003',
    'TM-2026-0028': '20260201004',
    'TM-2025-0098': '20160110005',
    'TM-2026-0071': '20240601006',
    'TM-2026-0012': '20260120007'
  };
  const SAMPLE_CASE_DETAILS = {
    applicant: '深圳市唯德科创信息有限公司',
    goodsServices: '计算机软件出租、计算机软件维护和更新、为他人提供计算机软件设计、计算机数据恢复、数据加密服务与网站维护。'
  };

  const NICE_CLASS_NAMES = {
    1: '化工原料', 2: '颜料油漆', 3: '日化用品', 4: '燃料油脂',
    5: '医药制剂', 6: '金属材料', 7: '机械设备', 8: '手工器具',
    9: '科学仪器', 10: '医疗器械', 11: '灯具空调', 12: '运输工具',
    13: '军火烟火', 14: '珠宝钟表', 15: '乐器乐器', 16: '办公用品',
    17: '橡胶制品', 18: '皮革皮具', 19: '建筑材料', 20: '家具工艺',
    21: '厨房洁具', 22: '绳网袋篷', 23: '纺织纱线', 24: '布料床单',
    25: '服装鞋帽', 26: '纽扣拉链', 27: '地毯席垫', 28: '健身器材',
    29: '肉蛋奶鱼', 30: '方便食品', 31: '农林生鲜', 32: '啤酒饮料',
    33: '酒精酒品', 34: '烟草烟具', 35: '广告销售', 36: '金融保险',
    37: '建筑修理', 38: '电信通讯', 39: '运输仓储', 40: '材料加工',
    41: '教育娱乐', 42: '科技服务', 43: '餐饮住宿', 44: '医疗园艺',
    45: '法律安全'
  };

  const STATUS_MAP = {
    'examining': { label: '审查中', color: 'blue' },
    'pending': { label: '受理中', color: 'green' },
    'defense_period': { label: '答辩期', color: 'orange' },
    'preparing': { label: '准备材料', color: 'gray' },
    'waiting_payment': { label: '待缴费', color: 'red' },
    'registered': { label: '已注册', color: 'success' },
    'rejected': { label: '已驳回', color: 'danger' },
    'appeal': { label: '行政诉讼', color: 'purple' },
    'evidence': { label: '证据收集', color: 'cyan' },
    'first_instance': { label: '一审中', color: 'indigo' }
  };

  // ==================== 工具函数 ====================
  function generateId(prefix) {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${ts}-${rand}`;
  }

  function getToday(timeZone = 'Asia/Shanghai') {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const values = {};
    parts.forEach(part => { values[part.type] = part.value; });
    return `${values.year}-${values.month}-${values.day}`;
  }

  function daysBetween(date1, date2) {
    const parseCalendarDate = value => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
      if (!match) return NaN;
      const [, year, month, day] = match.map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return NaN;
      return date.getTime();
    };
    return Math.round((parseCalendarDate(date2) - parseCalendarDate(date1)) / 86400000);
  }

  function getDeadlineBucket(deadline, today = getToday()) {
    const days = daysBetween(today, deadline);
    if (!Number.isFinite(days)) return 'unknown';
    if (days < 0) return 'overdue';
    if (days === 0) return 'today';
    if (days <= 7) return 'upcoming';
    return 'later';
  }

  function isDeadlineWithin(deadline, today = getToday(), days = 7) {
    const distance = daysBetween(today, deadline);
    return Number.isFinite(distance) && distance > 0 && distance <= days;
  }

  function storageGet(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Storage read error:', e);
      return null;
    }
  }

  function storageSet(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Storage write error:', e);
      return false;
    }
  }

  function getEntity(key) {
    return storageGet(key) || [];
  }

  function setEntity(key, data) {
    return storageSet(key, data);
  }

  // ==================== 种子数据 ====================
  function seedData() {
    const today = getToday();
    const todayDate = new Date(today);
    const dateOffset = (days) => {
      const d = new Date(todayDate);
      d.setUTCDate(d.getUTCDate() + days);
      return d.toISOString().split('T')[0];
    };

    // --- 品牌数据 ---
    const brands = [
      {
        id: 'yunzhi', name: '云智', type: 'internal',
        trademarkImage: '../assets/tm-yunzhi.png',
        totalClasses: 4, registeredCount: 3, pendingCount: 1, expiredCount: 0, riskLevel: 'low',
        classMatrix: {
          '9': { status: 'registered', regNo: '78954321', regDate: '2025-01-20' },
          '35': { status: 'pending', appNo: 'TM-2026-0042', appDate: '2026-01-15' },
          '38': { status: 'registered', regNo: '78954322', regDate: '2025-02-10' },
          '42': { status: 'registered', regNo: '78954323', regDate: '2025-03-05' }
        },
        description: '云计算与智能服务平台',
        createdAt: '2024-01-15'
      },
      {
        id: 'zhilian', name: '智联', type: 'internal',
        trademarkImage: '../assets/tm-zhilian.png',
        totalClasses: 5, registeredCount: 4, pendingCount: 1, expiredCount: 0, riskLevel: 'medium',
        classMatrix: {
          '9': { status: 'registered', regNo: '78954401' },
          '35': { status: 'registered', regNo: '78954402' },
          '38': { status: 'registered', regNo: '78954403' },
          '42': { status: 'registered', regNo: '78954404' },
          '45': { status: 'pending', appNo: 'TM-2026-0031' }
        },
        description: '智能设备互联平台',
        createdAt: '2024-02-20'
      },
      {
        id: 'haiyi', name: '海翼', type: 'internal',
        trademarkImage: '../assets/tm-haiyi.png',
        totalClasses: 3, registeredCount: 2, pendingCount: 1, expiredCount: 0, riskLevel: 'low',
        classMatrix: {
          '12': { status: 'registered', regNo: '78954501' },
          '35': { status: 'registered', regNo: '78954502' },
          '37': { status: 'pending', appNo: 'TM-2026-0050' }
        },
        description: '智能出行与交通工具',
        createdAt: '2024-03-10'
      },
      {
        id: 'xinglian', name: '星联', type: 'internal',
        trademarkImage: '../assets/tm-xinglian.png',
        totalClasses: 6, registeredCount: 5, pendingCount: 0, expiredCount: 1, riskLevel: 'high',
        classMatrix: {
          '9': { status: 'registered', regNo: '78954601' },
          '35': { status: 'registered', regNo: '78954602' },
          '38': { status: 'registered', regNo: '78954603' },
          '41': { status: 'expired', regNo: '78954604', expiredDate: '2025-12-01' },
          '42': { status: 'registered', regNo: '78954605' },
          '45': { status: 'registered', regNo: '78954606' }
        },
        description: '星际通信与卫星网络',
        createdAt: '2024-01-05'
      },
      {
        id: 'yuedong', name: '悦动', type: 'internal',
        trademarkImage: '../assets/tm-yuedong.png',
        totalClasses: 2, registeredCount: 0, pendingCount: 2, expiredCount: 0, riskLevel: 'low',
        classMatrix: {
          '25': { status: 'pending', appNo: 'TM-2026-0056' },
          '35': { status: 'pending', appNo: 'TM-2026-0057' }
        },
        description: '运动健康生活方式品牌',
        createdAt: '2025-06-01'
      },
      {
        id: 'ruisi', name: '睿思', type: 'internal',
        trademarkImage: '../assets/tm-ruisi.png',
        totalClasses: 4, registeredCount: 3, pendingCount: 1, expiredCount: 0, riskLevel: 'medium',
        classMatrix: {
          '9': { status: 'registered', regNo: '78954801' },
          '35': { status: 'registered', regNo: '78954802' },
          '38': { status: 'pending', appNo: 'TM-2026-0071' },
          '42': { status: 'registered', regNo: '78954803' }
        },
        description: '人工智能与认知计算',
        createdAt: '2024-05-15'
      },
      {
        id: 'mingda', name: '明达', type: 'internal',
        trademarkImage: '../assets/tm-mingda.png',
        totalClasses: 3, registeredCount: 2, pendingCount: 1, expiredCount: 0, riskLevel: 'medium',
        classMatrix: {
          '35': { status: 'registered', regNo: '78954901' },
          '36': { status: 'registered', regNo: '78954902' },
          '42': { status: 'pending', appNo: 'TM-2026-0028' }
        },
        description: '智慧照明与能源管理',
        createdAt: '2024-07-20'
      },
      {
        id: 'qihang', name: '启航', type: 'internal',
        trademarkImage: '../assets/tm-qihang.png',
        totalClasses: 2, registeredCount: 1, pendingCount: 1, expiredCount: 0, riskLevel: 'low',
        classMatrix: {
          '35': { status: 'registered', regNo: '78955001' },
          '39': { status: 'pending', appNo: 'TM-2026-0080' }
        },
        description: '物流与供应链服务',
        createdAt: '2024-09-01'
      },
      {
        id: 'yuanjian', name: '远见', type: 'internal',
        trademarkImage: '../assets/tm-yuanjian.png',
        totalClasses: 2, registeredCount: 0, pendingCount: 2, expiredCount: 0, riskLevel: 'low',
        classMatrix: {
          '35': { status: 'pending', appNo: 'TM-2026-0012' },
          '42': { status: 'pending', appNo: 'TM-2026-0013' }
        },
        description: '战略咨询与数据分析',
        createdAt: '2025-01-10'
      }
    ];

    // --- 律所数据 ---
    const lawFirms = [
      {
        id: 'jincheng', name: '金诚律师事务所',
        casesCount: 45, rating: 4.8, responseTime: 2.3,
        responseTimeFormatted: '2.3h',
        successRate: 92, feeLevel: 'high', feeLevelLabel: '高',
        feeRange: '>500元/小时',
        status: 'active', contact: '陈律师',
        expertise: { '驳回复审': 92, '诉讼': 85, '新申请': 78, '异议': 88, '续展': 95 },
        reviews: [
          { rating: 5, text: '响应迅速，驳回复审材料质量高', author: 'Missy', date: '2026-04-15' }
        ]
      },
      {
        id: 'zhongyu', name: '中誉知识产权',
        casesCount: 38, rating: 4.5, responseTime: 4.1,
        responseTimeFormatted: '4.1h',
        successRate: 88, feeLevel: 'medium', feeLevelLabel: '中',
        feeRange: '300-500元/小时',
        status: 'active', contact: '李代理',
        expertise: { '驳回复审': 82, '诉讼': 75, '新申请': 90, '异议': 85, '续展': 92 },
        reviews: []
      },
      {
        id: 'baker', name: '美国Baker律所',
        casesCount: 12, rating: 4.7, responseTime: 8.5,
        responseTimeFormatted: '8.5h',
        successRate: 90, feeLevel: 'high', feeLevelLabel: '高',
        feeRange: '>800美元/小时',
        status: 'active', contact: 'John Smith',
        expertise: { '海外申请': 95, '马德里': 92, '美国诉讼': 88 },
        reviews: []
      },
      {
        id: 'muller', name: '德国Müller事务所',
        casesCount: 8, rating: 4.3, responseTime: 12,
        responseTimeFormatted: '1.5工作日',
        successRate: 85, feeLevel: 'medium-high', feeLevelLabel: '中高',
        feeRange: '500-800欧元/小时',
        status: 'active', contact: 'Hans Müller',
        expertise: { '欧盟申请': 90, '德国诉讼': 85, '异议': 80 },
        reviews: []
      },
      {
        id: 'tokkyo', name: '日本东京特许事务所',
        casesCount: 6, rating: 4.6, responseTime: 6,
        responseTimeFormatted: '6h',
        successRate: 91, feeLevel: 'medium', feeLevelLabel: '中',
        feeRange: '300-600美元/小时',
        status: 'active', contact: '田中太郎',
        expertise: { '日本申请': 95, '东亚布局': 90 },
        reviews: []
      }
    ];

    // --- 案件数据 ---
    const cases = [
      {
        id: 'TM-2026-0042', brandId: 'yunzhi', brandName: '云智',
        trademarkImage: '../assets/tm-yunzhi.png',
        type: 'domestic', country: '中国', businessType: '驳回', businessTypeCode: 'rejection', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0042'],
        ...SAMPLE_CASE_DETAILS,
        status: '已驳回', statusCode: 'rejected',
        niceClasses: [9, 35, 38, 42],
        niceClassNames: '9, 35, 38, 42',
        applicationDate: '2026-01-15',
        officialDeadline: dateOffset(2),
        internalDeadline: dateOffset(-1),
        currentProgress: 65,
        lawFirmId: 'jincheng', lawFirmName: '金诚律师事务所',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 101500, feePaid: 4500, feePending: 97000,
        timeline: [
          { id: 'tl-1', title: '案件创建', date: '2026-01-15', actor: 'Missy', actorType: 'internal', status: 'completed', detail: '知识产权部发起"云智"商标第35类新申请，指定金诚律所为代理机构' },
          { id: 'tl-2', title: '委托代理确认', date: '2026-01-18', actor: '金诚律师事务所', actorType: 'lawfirm', status: 'completed', detail: '陈律师确认接受委托，代理费报价¥85,000（一审），官费预估¥1,500' },
          { id: 'tl-3', title: '申请材料准备', date: '2026-01-20', actor: '金诚律所', actorType: 'lawfirm', status: 'completed', detail: '完成商标图样优化、商品/服务分类细化（35类：广告、商业管理、零售服务等）' },
          { id: 'tl-4', title: '提交新申请', date: '2026-01-22', actor: '商标局受理处', actorType: 'system', status: 'completed', detail: '申请号：20260115001，申请类别：第35类，规费已缴纳' },
          { id: 'tl-5', title: '形式审查通过', date: '2026-02-01', actor: '商标局审查一部', actorType: 'system', status: 'completed', detail: '申请文件齐全、图样清晰、类别划分符合要求，进入实质审查阶段' },
          { id: 'tl-6', title: '实质审查驳回', date: '2026-03-15', actor: '商标局审查二部', actorType: 'system', status: 'rejected', detail: '驳回理由：与在先注册商标"云智科技"（注册号78954321，第9类）构成近似商标，违反《商标法》第三十条' },
          { id: 'tl-7', title: '案件分析会议', date: '2026-03-20', actor: 'Missy / 陈律师', actorType: 'lawfirm', status: 'completed', detail: '会议结论：第9类与第35类商品/服务关联度较低，可尝试通过"商品/服务不类似"+"商标不近似"双路径论证' },
          { id: 'tl-8', title: '类似案例检索', date: '2026-03-25', actor: '金诚律所', actorType: 'lawfirm', status: 'completed', detail: '检索到3件支持性判例：（2024）京73行终1234号、（2023）京73行终5678号、（2023）商标异字第9012号' },
          { id: 'tl-9', title: '驳回复审理由书 v1', date: '2026-04-10', actor: '金诚律所', actorType: 'lawfirm', status: 'completed', detail: '完成初稿，重点论证：① 第9类与第35类商品/服务不构成类似；② "云智"与"云智科技"在呼叫、含义上存在差异' },
          { id: 'tl-10', title: '法务批注反馈', date: '2026-04-15', actor: 'Missy', actorType: 'internal', status: 'completed', detail: '反馈意见：整体逻辑通顺，但需补充第35类近三年实际使用证据（合同、发票、宣传材料），增强"实际使用+知名度"论证' },
          { id: 'tl-11', title: '驳回复审材料准备', date: '2026-04-20', actor: '金诚律所', actorType: 'lawfirm', status: 'current', detail: '正在进行：补充使用证据、市场调研报告、理由书v2修订' },
          { id: 'tl-12', title: '复审提交', date: '', actor: '', actorType: '', status: 'pending', detail: '待进行：理由书v2批注通过后，向商评委提交复审申请' }
        ],
        documents: [
          { id: 'doc-1', name: '商标注册申请书.pdf', type: 'official', typeLabel: '官方文件', size: '2.3MB', uploadDate: '2026-01-22', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-2', name: '商标代理委托书.pdf', type: 'official', typeLabel: '官方文件', size: '520KB', uploadDate: '2026-01-18', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-3', name: '驳回通知书.pdf', type: 'official', typeLabel: '官方文件', size: '1.1MB', uploadDate: '2026-04-03', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-4', name: '驳回分析备忘录.docx', type: 'lawfirm', typeLabel: '律所提交', size: '320KB', uploadDate: '2026-03-22', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-5', name: '类似案例检索报告.pdf', type: 'lawfirm', typeLabel: '律所提交', size: '2.1MB', uploadDate: '2026-03-25', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-6', name: '驳回复审理由书_v1.docx', type: 'lawfirm', typeLabel: '律所提交', size: '780KB', uploadDate: '2026-04-10', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-7', name: '法务批注意见_v1.pdf', type: 'internal', typeLabel: '内部文件', size: '450KB', uploadDate: '2026-04-15', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-8', name: '市场调研报告_云智品牌.pdf', type: 'evidence', typeLabel: '证据材料', size: '8.2MB', uploadDate: '2026-04-25', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-9', name: '商标使用证据汇总.zip', type: 'evidence', typeLabel: '证据材料', size: '15.6MB', uploadDate: '2026-04-28', status: 'normal', statusLabel: '正常', url: '#' },
          { id: 'doc-10', name: '驳回复审理由书_v2.docx', type: 'lawfirm', typeLabel: '律所提交', size: '950KB', uploadDate: '2026-05-03', status: 'pending_review', statusLabel: '待批注', url: '#' }
        ],
        messages: [
          { id: 'msg-1', sender: '系统通知', senderAvatar: '系', senderType: 'system', content: '商标新申请已提交，申请号：20260115001，申请类别：第35类，当前状态：受理中', date: '2026-01-22 09:00', type: 'message' },
          { id: 'msg-2', sender: '陈律师 · 金诚律所', senderAvatar: '陈', senderType: 'lawfirm', content: '已确认接受委托，开始准备申请材料。预计1月20日前完成材料准备，请确认商品/服务清单。', date: '2026-01-18 14:30', type: 'message' },
          { id: 'msg-3', sender: 'Missy', senderAvatar: 'M', senderType: 'internal', content: '商品/服务清单已确认，第35类包含：广告、商业管理辅助、替他人推销、零售服务等。请按此清单准备。', date: '2026-01-19 10:15', type: 'message' },
          { id: 'msg-4', sender: '系统通知', senderAvatar: '系', senderType: 'system', content: '形式审查已通过，申请文件齐全，图样清晰，进入实质审查阶段。预计审查周期：3-4个月。', date: '2026-02-01 11:00', type: 'message' },
          { id: 'msg-5', sender: '系统通知', senderAvatar: '系', senderType: 'system', content: '⚠️ 收到驳回通知书！商标局认定与在先商标"云智科技"（78954321，第9类）近似，违反《商标法》第三十条。', date: '2026-04-03 16:20', type: 'message' },
          { id: 'msg-6', sender: '陈律师 · 金诚律所', senderAvatar: '陈', senderType: 'lawfirm', content: '建议尽快召开案件分析会议。初步判断：第9类（科学仪器）与第35类（广告销售）关联度较低，可尝试双路径论证。', date: '2026-04-03 17:00', type: 'message' },
          { id: 'msg-7', sender: 'Missy', senderAvatar: 'M', senderType: 'internal', content: '同意召开分析会议。请提前准备：① 类似案例检索；② 商品/服务类似性判断依据；③ 复审成功率评估。会议时间：3月20日14:00。', date: '2026-04-03 18:30', type: 'message' },
          { id: 'msg-8', sender: '陈律师 · 金诚律所', senderAvatar: '陈', senderType: 'lawfirm', content: '驳回复审理由书v1已提交，请审核。核心论点：第9类与第35类不构成类似商品/服务，且两商标在呼叫、含义上存在显著差异。', date: '2026-04-10 11:00', type: 'message' },
          { id: 'msg-9', sender: 'Missy', senderAvatar: 'M', senderType: 'internal', content: '理由书v1已审核。整体逻辑通顺，论证结构清晰，但存在以下不足：1）第35类实际使用证据不足；2）知名度论证缺少销售数据支撑；3）建议在"商标不近似"部分补充消费者认知调查。请修订后提交v2。', date: '2026-04-12 16:45', type: 'message' },
          { id: 'msg-10', sender: '陈律师 · 金诚律所', senderAvatar: '陈', senderType: 'lawfirm', content: '收到批注意见。已安排调研团队补充：① 近三年第35类使用合同及发票（预计15份）；② 品牌知名度市场调研（覆盖北上广深）；③ 消费者认知度问卷（样本量N=500）。预计4月25日前完成。', date: '2026-04-13 09:20', type: 'message' },
          { id: 'msg-11', sender: '陈律师 · 金诚律所', senderAvatar: '陈', senderType: 'lawfirm', content: '驳回复审理由书v2已提交，请法务审核。本次重点补充了：第35类使用证据（合同、发票、宣传材料）、品牌市场调研报告、消费者认知度调查数据。', date: '2026-05-03 10:30', type: 'message' },
          { id: 'msg-12', sender: 'Missy', senderAvatar: 'M', senderType: 'internal', content: '收到v2，我将在今日内完成审核。关于证据链的完整性请再确认一下：① 合同金额是否覆盖近三年；② 发票与合同是否一一对应；③ 调研样本是否具有代表性。', date: '2026-05-03 11:00', type: 'message' }
        ],
        tags: ['紧急', '复审', '近似驳回', '绝限临近'],
        createdAt: '2026-01-15', updatedAt: '2026-05-03'
      },
      {
        id: 'TM-2026-0031', brandId: 'zhilian', brandName: '智联',
        trademarkImage: '../assets/tm-zhilian.png',
        type: 'domestic', country: '中国', businessType: '维权相关', businessTypeCode: 'rights_protection', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0031'],
        status: '答辩期', statusCode: 'defense_period',
        niceClasses: [9, 35, 38],
        niceClassNames: '9, 35, 38',
        applicationDate: '2025-11-10',
        officialDeadline: dateOffset(3),
        internalDeadline: dateOffset(1),
        currentProgress: 45,
        lawFirmId: 'zhongyu', lawFirmName: '中誉知识产权',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 62000, feePaid: 2000, feePending: 60000,
        timeline: [
          { id: 'tl-1', title: '案件创建', date: '2025-11-10', actor: 'Missy', actorType: 'internal', status: 'completed', detail: '' },
          { id: 'tl-2', title: '收到异议申请', date: '2026-02-20', actor: '中誉知识产权', actorType: 'lawfirm', status: 'completed', detail: '第三方提出异议' },
          { id: 'tl-3', title: '异议答辩准备', date: '2026-03-01', actor: '中誉知识产权', actorType: 'lawfirm', status: 'current', detail: '准备异议答辩材料，办理日期见案卷期限。' }
        ],
        documents: [
          { id: 'doc-1', name: '异议答辩书.pdf', type: 'lawfirm', typeLabel: '律所提交', size: '1.8MB', uploadDate: '2026-04-25', status: 'pending_review', statusLabel: '待批注', url: '#' }
        ],
        messages: [
          { id: 'msg-1', sender: '中誉知识产权', senderAvatar: '中', senderType: 'lawfirm', content: '异议答辩书已提交，请确认是否需要补充证据材料。', date: '2026-04-25 16:00', type: 'message' }
        ],
        tags: ['高优先级', '异议'],
        createdAt: '2025-11-10', updatedAt: '2026-04-25'
      },
      {
        id: 'TM-2026-0056', brandId: 'yuedong', brandName: '悦动',
        trademarkImage: '../assets/tm-yuedong.png',
        type: 'domestic', country: '中国', businessType: '新申请补位申请', businessTypeCode: 'new_apply', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0056'],
        status: '受理中', statusCode: 'pending',
        niceClasses: [25, 35],
        niceClassNames: '25, 35',
        applicationDate: '2026-03-20',
        officialDeadline: dateOffset(28),
        internalDeadline: dateOffset(21),
        currentProgress: 20,
        lawFirmId: 'zhongyu', lawFirmName: '中誉知识产权',
        responsibleUser: '王流程', responsibleUserId: 'wang',
        feeTotal: 35000, feePaid: 3500, feePending: 31500,
        timeline: [
          { id: 'tl-1', title: '案件创建', date: '2026-03-20', actor: '王流程', actorType: 'internal', status: 'completed', detail: '' },
          { id: 'tl-2', title: '提交申请', date: '2026-03-25', actor: '商标局', actorType: 'system', status: 'current', detail: '受理中' }
        ],
        documents: [],
        messages: [],
        tags: [],
        createdAt: '2026-03-20', updatedAt: '2026-03-25'
      },
      {
        id: 'TM-2026-0028', brandId: 'mingda', brandName: '明达',
        trademarkImage: '../assets/tm-mingda.png',
        type: 'domestic', country: '中国', businessType: '驳回', businessTypeCode: 'rejection', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0028'],
        status: '准备材料', statusCode: 'preparing',
        niceClasses: [35, 36, 42],
        niceClassNames: '35, 36, 42',
        applicationDate: '2026-02-01',
        officialDeadline: dateOffset(0),
        internalDeadline: dateOffset(-3),
        currentProgress: 35,
        lawFirmId: 'jincheng', lawFirmName: '金诚律师事务所',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 72000, feePaid: 5000, feePending: 67000,
        timeline: [
          { id: 'tl-1', title: '案件创建', date: '2026-02-01', actor: 'Missy', actorType: 'internal', status: 'completed', detail: '' },
          { id: 'tl-2', title: '收到不予注册决定', date: '2026-04-01', actor: '商标局', actorType: 'system', status: 'completed', detail: '引证商标：明达照明' },
          { id: 'tl-3', title: '复审材料准备', date: '2026-04-05', actor: '金诚律所', actorType: 'lawfirm', status: 'current', detail: '准备复审材料，办理日期见案卷期限。' }
        ],
        documents: [],
        messages: [],
        tags: ['复审'],
        createdAt: '2026-02-01', updatedAt: '2026-04-05'
      },
      {
        id: 'TM-2025-0098', brandId: 'xinglian', brandName: '星联',
        trademarkImage: '../assets/tm-xinglian.png',
        type: 'domestic', country: '中国', businessType: '变转续补', businessTypeCode: 'transfer_renewal', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2025-0098'],
        status: '待缴费', statusCode: 'waiting_payment',
        niceClasses: [9, 35, 38, 41, 42, 45],
        niceClassNames: '9, 35, 38, 41, 42, 45',
        applicationDate: '2016-01-10',
        officialDeadline: dateOffset(6),
        internalDeadline: dateOffset(3),
        currentProgress: 80,
        lawFirmId: 'jincheng', lawFirmName: '金诚律师事务所',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 18000, feePaid: 0, feePending: 18000,
        timeline: [
          { id: 'tl-1', title: '案件创建', date: '2026-01-10', actor: 'Missy', actorType: 'internal', status: 'completed', detail: '续展期届满前6个月' },
          { id: 'tl-2', title: '续展材料准备', date: '2026-01-15', actor: '金诚律所', actorType: 'lawfirm', status: 'completed', detail: '' },
          { id: 'tl-3', title: '缴纳官费', date: '', actor: '', actorType: '', status: 'current', detail: '待缴费 绝限 2026-05-10' }
        ],
        documents: [],
        messages: [],
        tags: ['紧急', '续展', '官费待缴'],
        createdAt: '2026-01-10', updatedAt: '2026-01-15'
      },
      {
        id: 'TM-2026-0071', brandId: 'ruisi', brandName: '睿思',
        trademarkImage: '../assets/tm-ruisi.png',
        type: 'domestic', country: '中国', businessType: '维权相关', businessTypeCode: 'rights_protection', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0071'],
        status: '证据收集', statusCode: 'evidence',
        niceClasses: [9, 35, 38, 42],
        niceClassNames: '9, 35, 38, 42',
        applicationDate: '2024-06-01',
        officialDeadline: dateOffset(-2),
        internalDeadline: dateOffset(-5),
        currentProgress: 40,
        lawFirmId: 'zhongyu', lawFirmName: '中誉知识产权',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 55000, feePaid: 10000, feePending: 45000,
        timeline: [
          { id: 'tl-1', title: '收到撤三通知', date: '2026-03-15', actor: '商标局', actorType: 'system', status: 'completed', detail: '被申请撤销第38类注册' },
          { id: 'tl-2', title: '证据收集', date: '2026-04-01', actor: '中誉知识产权', actorType: 'lawfirm', status: 'current', detail: '收集使用证据，办理日期见案卷期限。' }
        ],
        documents: [],
        messages: [],
        tags: ['撤三', '证据'],
        createdAt: '2024-06-01', updatedAt: '2026-04-01'
      },
      {
        id: 'TM-2026-0012', brandId: 'yuanjian', brandName: '远见',
        trademarkImage: '../assets/tm-yuanjian.png',
        type: 'domestic', country: '中国', businessType: '异议申请', businessTypeCode: 'opposition', applicationNumber: SAMPLE_APPLICATION_NUMBERS['TM-2026-0012'],
        status: '准备材料', statusCode: 'preparing',
        niceClasses: [35, 42],
        niceClassNames: '35, 42',
        applicationDate: '2026-01-20',
        officialDeadline: dateOffset(41),
        internalDeadline: dateOffset(35),
        currentProgress: 25,
        lawFirmId: 'jincheng', lawFirmName: '金诚律师事务所',
        responsibleUser: '赵法务', responsibleUserId: 'zhao',
        feeTotal: 48000, feePaid: 8000, feePending: 40000,
        timeline: [
          { id: 'tl-1', title: '发现侵权商标', date: '2026-01-18', actor: '监测中心', actorType: 'system', status: 'completed', detail: '发现"远见科技"抢注' },
          { id: 'tl-2', title: '异议材料准备', date: '2026-01-20', actor: '金诚律所', actorType: 'lawfirm', status: 'current', detail: '绝限 2026-06-15' }
        ],
        documents: [],
        messages: [],
        tags: ['异议', '监测发现'],
        createdAt: '2026-01-20', updatedAt: '2026-01-20'
      },
      {
        id: 'TM-2025-0156', brandId: 'horizon', brandName: 'Horizon',
        trademarkImage: '../assets/tm-horizon.png',
        type: 'overseas', country: '美国', businessType: '商标诉讼', businessTypeCode: 'litigation', applicationNumber: '98/765,432', registrationNumber: '',
        status: '行政诉讼', statusCode: 'appeal',
        niceClasses: [9, 38],
        niceClassNames: '9, 38',
        applicationDate: '2025-08-15',
        officialDeadline: dateOffset(58),
        internalDeadline: dateOffset(50),
        currentProgress: 50,
        lawFirmId: 'baker', lawFirmName: '美国Baker律所',
        responsibleUser: 'Missy', responsibleUserId: 'zhang',
        feeTotal: 320000, feePaid: 160000, feePending: 160000,
        timeline: [
          { id: 'tl-1', title: '美国商标驳回', date: '2025-12-01', actor: 'USPTO', actorType: 'system', status: 'completed', detail: '驳回理由：描述性' },
          { id: 'tl-2', title: '行政诉讼提起', date: '2026-01-15', actor: 'Baker律所', actorType: 'lawfirm', status: 'current', detail: 'TTAB审理中' }
        ],
        documents: [],
        messages: [],
        tags: ['海外', '美国', '行政诉讼'],
        createdAt: '2025-08-15', updatedAt: '2026-01-15'
      },
      {
        id: 'TM-2025-0189', brandId: 'haiyi', brandName: '海翼',
        trademarkImage: '../assets/tm-haiyi.png', type: 'overseas', country: '马德里体系',
        businessType: '国际申请', businessTypeCode: 'madrid', applicationNumber: '20250815002',
        status: '审查中', statusCode: 'examining', niceClasses: [9, 35, 42],
        applicationDate: '2025-08-15', officialDeadline: dateOffset(15), internalDeadline: dateOffset(9),
        responsibleUser: '李流程', responsibleUserId: 'li', lawFirmName: '金诚律师事务所',
        timeline: [{ id: 'tl-madrid', title: '国际申请审查', date: '2026-04-25', actor: '李流程', status: 'current', detail: '核对指定成员范围并确认费用凭证。' }],
        documents: [], messages: [], createdAt: '2025-08-15', updatedAt: '2026-04-25'
      }
    ];

    // --- 待办数据 ---
    const todos = [
      { id: 'todo-1', title: "商标'云智'驳回复审材料准备", caseId: 'TM-2026-0042', caseName: '云智-驳回复审', description: '汇总商标使用证据和理由书修订意见，记录本次材料复核结论。', type: '案件处理', typeLabel: '案件处理', priority: 'urgent', priorityLabel: '紧急', deadline: dateOffset(-1), status: 'pending', statusLabel: '待处理', createdAt: '2026-04-20', assignee: 'Missy' },
      { id: 'todo-2', title: '马德里国际申请WIPO费用支付确认', caseId: 'TM-2025-0189', caseName: '海翼-马德里申请', type: '费用审批', typeLabel: '费用审批', priority: 'high', priorityLabel: '高', deadline: dateOffset(3), status: 'pending', statusLabel: '待审批', createdAt: '2026-04-25', assignee: 'Missy' },
      { id: 'todo-3', title: '律所提交的异议答辩书审核', caseId: 'TM-2026-0031', caseName: '智联-异议答辩', type: '文件批注', typeLabel: '文件批注', priority: 'high', priorityLabel: '高', deadline: dateOffset(1), status: 'pending', statusLabel: '待批注', createdAt: '2026-04-28', assignee: 'Missy' },
      { id: 'todo-4', title: '品牌A 第35类补充注册评估', caseId: null, caseName: null, type: '风险评估', typeLabel: '风险评估', priority: 'medium', priorityLabel: '中', deadline: dateOffset(8), status: 'pending', statusLabel: '待评估', createdAt: '2026-04-15', assignee: 'Missy' },
      { id: 'todo-5', title: '年度商标续展预算编制', caseId: null, caseName: null, type: '预算编制', typeLabel: '预算编制', priority: 'medium', priorityLabel: '中', deadline: dateOffset(11), status: 'pending', statusLabel: '待编制', createdAt: '2026-04-01', assignee: 'Missy' },
      { id: 'todo-6', title: "'星联'商标使用证据收集", caseId: 'TM-2025-0098', caseName: '星联-续展', type: '证据管理', typeLabel: '证据管理', priority: 'normal', priorityLabel: '普通', deadline: dateOffset(4), status: 'pending', statusLabel: '待收集', createdAt: '2026-04-10', assignee: 'Missy' },
      { id: 'todo-7', title: '金诚律所Q2服务评价', caseId: null, caseName: null, type: '服务评价', typeLabel: '服务评价', priority: 'normal', priorityLabel: '普通', deadline: dateOffset(21), status: 'pending', statusLabel: '待评价', createdAt: '2026-04-05', assignee: 'Missy' },
      { id: 'todo-8', title: '商标监测周报确认', caseId: null, caseName: null, type: '监测报告', typeLabel: '监测报告', priority: 'low', priorityLabel: '低', deadline: dateOffset(26), status: 'pending', statusLabel: '待确认', createdAt: '2026-04-20', assignee: 'Missy' }
    ];

    // --- 费用数据 ---
    const fees = [
      { id: 'fee-1', caseId: 'TM-2026-0042', brandName: '云智', type: '代理费', typeLabel: '代理费', amount: 85000, currency: 'CNY', paid: 0, status: 'pending', note: '驳回复审代理费（一审）', createdAt: '2026-01-15' },
      { id: 'fee-2', caseId: 'TM-2026-0042', brandName: '云智', type: '官费', typeLabel: '官费', amount: 1500, currency: 'CNY', paid: 1500, status: 'paid', note: '驳回复审官费', createdAt: '2026-01-22' },
      { id: 'fee-6', caseId: 'TM-2026-0042', brandName: '云智', type: '调查费', typeLabel: '调查费', amount: 12000, currency: 'CNY', paid: 0, status: 'pending', note: '市场调研及证据收集（消费者认知度调查N=500）', createdAt: '2026-04-15' },
      { id: 'fee-7', caseId: 'TM-2026-0042', brandName: '云智', type: '检索费', typeLabel: '检索费', amount: 3000, currency: 'CNY', paid: 3000, status: 'paid', note: '类似案例检索及分析报告', createdAt: '2026-03-20' },
      { id: 'fee-3', caseId: 'TM-2026-0031', brandName: '智联', type: '代理费', typeLabel: '代理费', amount: 60000, currency: 'CNY', paid: 0, status: 'pending', note: '异议答辩代理费', createdAt: '2025-11-10' },
      { id: 'fee-4', caseId: 'TM-2026-0031', brandName: '智联', type: '官费', typeLabel: '官费', amount: 2000, currency: 'CNY', paid: 2000, status: 'paid', note: '异议答辩官费', createdAt: '2025-12-01' },
      { id: 'fee-5', caseId: 'TM-2025-0098', brandName: '星联', type: '官费', typeLabel: '官费', amount: 18000, currency: 'CNY', paid: 0, status: 'pending', note: '6类续展官费（每类3000）', createdAt: '2026-01-10' }
    ];

    // --- 费用申请数据 ---
    const feeApps = [
      {
        id: 'FA-2026-0089', title: '马德里国际申请WIPO费用支付',
        caseId: 'TM-2025-0189', caseName: '海翼-马德里申请',
        applicant: 'Missy', applicantDept: '知识产权部',
        amount: 156000, currency: 'CNY',
        items: [
          { type: '官费', typeLabel: '官费', amount: 56000, note: 'WIPO基础费+指定国费' },
          { type: '代理费', typeLabel: '代理费', amount: 100000, note: 'Baker律所代理费' }
        ],
        status: 'pending', statusLabel: '待审批',
        flow: [
          { level: 1, role: '申请人', name: 'Missy', dept: '知识产权部', status: 'completed', actionAt: '2026-05-01 10:00' },
          { level: 2, role: '部门审批', name: '李总监', dept: '知识产权部', status: 'current', actionAt: null },
          { level: 3, role: '财务审批', name: '王财务', dept: '财务部', status: 'pending', actionAt: null }
        ],
        cc: ['刘助理'],
        attachments: [{ name: 'Baker报价单.pdf', size: '1.2MB' }],
        createdAt: '2026-05-01', updatedAt: '2026-05-01'
      }
    ];

    // --- 监测任务数据 ---
    const monitorTasks = [
      { id: 'monitor-1', name: '云智品牌监测', keywords: ['云智', 'YunZhi'], classes: [9, 35, 38, 42], regions: ['CN'], alertThreshold: 80, status: 'active', matchCount: 3, createdAt: '2026-01-01' },
      { id: 'monitor-2', name: '智联品牌监测', keywords: ['智联', 'ZhiLian'], classes: [9, 35, 38], regions: ['CN', 'US'], alertThreshold: 75, status: 'active', matchCount: 2, createdAt: '2026-01-01' },
      { id: 'monitor-3', name: '竞品批量监测', keywords: ['星联', '海翼'], classes: [9, 12, 35], regions: ['CN', 'EU', 'US'], alertThreshold: 70, status: 'active', matchCount: 5, createdAt: '2026-02-01' }
    ];

    // --- 监测结果数据 ---
    const monitorResults = [
      { id: 'mr-1', taskId: 'monitor-1', taskName: '云智品牌监测', keyword: '云智', matchedName: '云智科技', appNo: '78954321', applicant: '深圳云智科技有限公司', niceClass: 9, similarity: 95, riskLevel: 'high', riskLabel: '高', myImage: '../assets/tm-yunzhi.png', matchedImage: '../assets/tm-yunzhi-tech.png', status: 'unhandled', monitorDate: dateOffset(-1), suggestion: '异议/谈判' },
      { id: 'mr-2', taskId: 'monitor-1', taskName: '云智品牌监测', keyword: '云智', matchedName: '智云', appNo: '78951234', applicant: '北京智云时代', niceClass: 38, similarity: 78, riskLevel: 'medium', riskLabel: '中', myImage: '../assets/tm-yunzhi.png', matchedImage: '../assets/tm-yunzhi.png', status: 'unhandled', monitorDate: dateOffset(-2), suggestion: '关注' },
      { id: 'mr-3', taskId: 'monitor-2', taskName: '智联品牌监测', keyword: '智联', matchedName: '智连', appNo: '78890123', applicant: '广州智连科技', niceClass: 38, similarity: 82, riskLevel: 'medium', riskLabel: '中', myImage: '../assets/tm-zhilian.png', matchedImage: '../assets/tm-zhilian.png', status: 'unhandled', monitorDate: dateOffset(-2), suggestion: '关注/异议' },
      { id: 'mr-4', taskId: 'monitor-1', taskName: '云智品牌监测', keyword: '云智', matchedName: '云之智慧', appNo: '78960001', applicant: '杭州云之公司', niceClass: 42, similarity: 65, riskLevel: 'low', riskLabel: '低', myImage: '../assets/tm-yunzhi.png', matchedImage: '../assets/tm-yunzhi.png', status: 'watching', monitorDate: dateOffset(-5), suggestion: '持续监测' },
      { id: 'mr-5', taskId: 'monitor-3', taskName: '竞品批量监测', keyword: '海翼', matchedName: '海翼出行', appNo: '78970001', applicant: '上海海翼科技', niceClass: 12, similarity: 88, riskLevel: 'high', riskLabel: '高', myImage: '../assets/tm-haiyi.png', matchedImage: '../assets/tm-haiyi.png', status: 'unhandled', monitorDate: dateOffset(-3), suggestion: '异议' }
    ];

    // --- 通知数据 ---
    const notifications = [
      { id: 'notif-1', type: 'deadline', typeLabel: '期限预警', title: '云智驳回复审官方绝限将至', content: '案件TM-2026-0042官方绝限为' + dateOffset(2) + '，剩余2天', relatedCaseId: 'TM-2026-0042', isRead: false, createdAt: dateOffset(0) + ' 09:00', actionUrl: 'case-detail.html?id=TM-2026-0042', actionText: '立即处理' },
      { id: 'notif-2', type: 'deadline', typeLabel: '期限预警', title: '智联异议答辩内部期限提醒', content: '案件TM-2026-0031内部期限为' + dateOffset(1) + '，剩余1天', relatedCaseId: 'TM-2026-0031', isRead: false, createdAt: dateOffset(0) + ' 09:30', actionUrl: 'case-detail.html?id=TM-2026-0031', actionText: '立即处理' },
      { id: 'notif-3', type: 'collaboration', typeLabel: '协作消息', title: '金诚律所提交新文件', content: '驳回复审理由书_v2已提交，请尽快审核', relatedCaseId: 'TM-2026-0042', isRead: false, createdAt: '2026-05-03 10:30', actionUrl: 'case-detail.html?id=TM-2026-0042&tab=docs', actionText: '查看文档' },
      { id: 'notif-4', type: 'approval', typeLabel: '审批提醒', title: '费用申请待审批', content: 'Missy提交的马德里费用申请¥156,000等待您的审批', relatedCaseId: 'FA-2026-0089', isRead: false, createdAt: '2026-05-01 10:05', actionUrl: 'fees.html?tab=approval', actionText: '去审批' },
      { id: 'notif-5', type: 'deadline', typeLabel: '期限预警', title: '星联续展官费待缴纳', content: '案件TM-2025-0098续展官费待缴纳，绝限' + dateOffset(6), relatedCaseId: 'TM-2025-0098', isRead: true, createdAt: '2026-04-28 14:00', actionUrl: 'case-detail.html?id=TM-2025-0098', actionText: '查看案件' }
    ];

    // --- 近期动态 ---
    const activities = [
      { id: 'act-1', type: 'official', typeLabel: '官文', icon: '📄', title: '商标"云智"收到驳回通知书', content: '商标局下发驳回通知书，引证在先商标78954321', caseId: 'TM-2026-0042', caseName: '云智-驳回复审', createdAt: '2026-05-03 14:30' },
      { id: 'act-2', type: 'collaboration', typeLabel: '协作', icon: '💬', title: '马德里申请"海翼"进入WIPO审查阶段', content: 'WIPO已分配国际注册号，进入形式审查', caseId: 'TM-2025-0189', caseName: '海翼-马德里申请', createdAt: '2026-05-02 09:15' },
      { id: 'act-3', type: 'collaboration', typeLabel: '协作', icon: '💬', title: '金诚律所提交异议答辩书（智联）', content: '异议答辩书及证据材料已上传系统', caseId: 'TM-2026-0031', caseName: '智联-异议答辩', createdAt: '2026-05-01 16:45' },
      { id: 'act-4', type: 'fee', typeLabel: '费用', icon: '💰', title: '星联商标续展官费已缴纳', content: '¥18,000续展官费已支付至商标局', caseId: 'TM-2025-0098', caseName: '星联-续展', createdAt: '2026-04-30 11:20' },
      { id: 'act-5', type: 'system', typeLabel: '系统', icon: '🔔', title: '监测发现新近似商标', content: '监测到"云智科技"（78954321）与云智相似度95%', caseId: 'mr-1', caseName: '监测-云智科技', createdAt: '2026-04-29 08:00' },
      { id: 'act-6', type: 'official', typeLabel: '官文', icon: '📄', title: '明达收到不予注册复审决定', content: '商标局维持不予注册决定，建议提起复审', caseId: 'TM-2026-0028', caseName: '明达-不予注册复审', createdAt: '2026-04-25 10:00' },
      { id: 'act-7', type: 'fee', typeLabel: '费用', icon: '💰', title: 'Q2代理费结算单已生成', content: '金诚律所Q2代理费结算单共计¥420,000', caseId: null, caseName: null, createdAt: '2026-04-20 16:00' },
      { id: 'act-8', type: 'collaboration', typeLabel: '协作', icon: '💬', title: '美国Horizon商标行政诉讼开庭通知', content: 'TTAB已排期，预计2026-06-15开庭', caseId: 'TM-2025-0156', caseName: 'Horizon-行政诉讼', createdAt: '2026-04-18 09:30' }
    ];

    const personal = demoPersonalRecords(cases, todos, storageGet(STORAGE_KEYS.DRAFTS) || {});
    // 演示数据只允许通过显式 seedData() 写入；任一写入失败都不报告成功。
    const writeResults = [
      storageSet(STORAGE_KEYS.BRANDS, brands),
      storageSet(STORAGE_KEYS.LAW_FIRMS, lawFirms),
      storageSet(STORAGE_KEYS.CASES, cases),
      storageSet(STORAGE_KEYS.TODOS, personal.todos),
      storageSet(STORAGE_KEYS.DRAFTS, personal.drafts),
      storageSet(STORAGE_KEYS.FEES, fees),
      storageSet(STORAGE_KEYS.FEE_APPS, feeApps),
      storageSet(STORAGE_KEYS.MONITOR_TASKS, monitorTasks),
      storageSet(STORAGE_KEYS.MONITOR_RESULTS, monitorResults),
      storageSet(STORAGE_KEYS.NOTIFICATIONS, notifications),
      storageSet(STORAGE_KEYS.ACTIVITIES, activities),
      storageSet(STORAGE_KEYS.USER_PREFS, {
        columnSettings: {},
        searchHistory: [],
        lastVisited: {}
      }),
      storageSet(STORAGE_KEYS.VERSION, CURRENT_VERSION)
    ];
    if (writeResults.some(result => !result)) {
      throw new Error('[DataService] Failed to persist all seed data');
    }
    console.log('[DataService] Seed data initialized successfully');
    return true;
  }

  // ==================== 初始化与增量迁移 ====================
  function init() {
    const version = storageGet(STORAGE_KEYS.VERSION);
    const dataKeys = [
      STORAGE_KEYS.CASES, STORAGE_KEYS.BRANDS, STORAGE_KEYS.TODOS, STORAGE_KEYS.FEES,
      STORAGE_KEYS.FEE_APPS, STORAGE_KEYS.LAW_FIRMS, STORAGE_KEYS.MONITOR_TASKS,
      STORAGE_KEYS.MONITOR_RESULTS, STORAGE_KEYS.NOTIFICATIONS, STORAGE_KEYS.ACTIVITIES
    ];
    let hasStoredData = true;
    try {
      hasStoredData = dataKeys.some(key => localStorage.getItem(key) !== null);
    } catch (e) {
      // 无法确认存储状态时不重建样例，避免覆盖已有数据。
      console.error('[DataService] Storage availability check failed:', e);
      return false;
    }
    if (!version && !hasStoredData) return seedData();
    if (version !== CURRENT_VERSION) {
      const cases = storageGet(STORAGE_KEYS.CASES);
      if (Array.isArray(cases)) {
        // Correct only the original sample numbers. Keep user-created and edited records.
        let changed = false;
        const migrated = cases.map(record => {
          const applicationNumber = SAMPLE_APPLICATION_NUMBERS[record.id];
          if (!applicationNumber || record.applicationNumber || record.registrationNumber !== applicationNumber) return record;
          changed = true;
          const details = record.id === 'TM-2026-0042' ? SAMPLE_CASE_DETAILS : {};
          return { ...details, ...record, applicationNumber, registrationNumber: '' };
        });
        if (changed && !storageSet(STORAGE_KEYS.CASES, migrated)) return false;
      }
      // Only add personal workspace examples to a store that contains the original demo.
      if (Array.isArray(cases) && cases.some(record => record.id === 'TM-2026-0042' && record.brandName === '云智')) {
        const todos = getEntity(STORAGE_KEYS.TODOS);
        const drafts = storageGet(STORAGE_KEYS.DRAFTS) || {};
        const personal = demoPersonalRecords(cases, todos, drafts);
        if (personal.todos.length !== todos.length && !storageSet(STORAGE_KEYS.TODOS, personal.todos)) return false;
        if (Object.keys(personal.drafts).length !== Object.keys(drafts).length && !storageSet(STORAGE_KEYS.DRAFTS, personal.drafts)) return false;
      }
      return storageSet(STORAGE_KEYS.VERSION, CURRENT_VERSION);
    }
    return true;
  }

  // ==================== CRUD 工厂 ====================
  function createCRUD(entityKey) {
    return {
      getAll: () => getEntity(entityKey),
      getById: (id) => getEntity(entityKey).find(item => item.id === id),
      query: (filters = {}) => {
        let results = getEntity(entityKey);
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            results = results.filter(item => {
              if (Array.isArray(value)) {
                return value.includes(item[key]);
              }
              if (typeof value === 'string' && value.includes('%')) {
                const searchTerm = value.replace(/%/g, '').toLowerCase();
                return String(item[key]).toLowerCase().includes(searchTerm);
              }
              return item[key] === value;
            });
          }
        });
        return results;
      },
      create: (data) => {
        const items = getEntity(entityKey);
        const newItem = { ...data, createdAt: getToday(), updatedAt: getToday() };
        items.push(newItem);
        return setEntity(entityKey, items) ? newItem : null;
      },
      update: (id, data) => {
        const items = getEntity(entityKey);
        const idx = items.findIndex(item => item.id === id);
        if (idx >= 0) {
          items[idx] = { ...items[idx], ...data, updatedAt: getToday() };
          return setEntity(entityKey, items) ? items[idx] : null;
        }
        return null;
      },
      delete: (id) => {
        const items = getEntity(entityKey);
        const filtered = items.filter(item => item.id !== id);
        if (filtered.length === items.length) return false;
        return setEntity(entityKey, filtered);
      }
    };
  }

  // ==================== 案件相关 ====================
  const casesCRUD = createCRUD(STORAGE_KEYS.CASES);

  function nextCaseNumber() {
    const prefix = 'TM-' + getToday().slice(0, 4) + '-';
    const existing = casesCRUD.getAll().filter(item => String(item.id).startsWith(prefix));
    const sequence = existing.reduce((max, item) => {
      const suffix = item.id.slice(prefix.length);
      return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
    }, 0) + 1;
    return prefix + String(sequence).padStart(4, '0');
  }

  function canReviewCase(record) {
    if (!record || record.enabled === false || getDemoActor().firmId) return false;
    return record.responsibleUserId ? record.responsibleUserId === CURRENT_USER.id : record.responsibleUser === CURRENT_USER.name;
  }

  function canOpenFirmCase(record) {
    const actor = getDemoActor();
    if (!actor.firmId || !record || record.enabled === false) return false;
    const firm = resolveCaseLawFirm(record);
    return firm?.id === actor.firmId && firm.status === 'active';
  }

  function getCaseDocuments(record) {
    const documents = record?.documents || [];
    const actor = getDemoActor();
    if (!actor.firmId) return documents;
    if (!canOpenFirmCase(record)) return [];
    return documents.filter(document => document.sharedWithFirmId === actor.firmId ||
      (document.source === 'lawfirm-return' && document.firmId === actor.firmId));
  }

  function getDeadlineSources(record) {
    return (record?.documents || []).filter(document => document.type === 'official' || document.typeLabel === '官文');
  }

  function getOfficialDeadline(record) {
    const date = String(record?.officialDeadline || '');
    if (!Number.isFinite(daysBetween(date, date))) return { date: '', state: 'missing' };
    const confirmation = record.deadlineConfirmations?.at(-1);
    return confirmation?.date === date && getDeadlineSources(record).some(document => document.id === confirmation.sourceId)
      ? { date, state: 'confirmed', confirmation }
      : { date, state: 'pending' };
  }

  function confirmOfficialDeadline(caseId, values) {
    const record = casesCRUD.getById(caseId);
    if (!canReviewCase(record)) return null;
    const { sourceId, receivedOn, date, previousId = '', shareSource = false } = values;
    const reason = String(values.reason || '').trim();
    const source = getDeadlineSources(record).find(document => document.id === sourceId);
    const history = record.deadlineConfirmations || [];
    const previous = history.at(-1);
    if (!source || previousId !== (previous?.id || '') || !Number.isFinite(daysBetween(receivedOn, date)) ||
        receivedOn > getToday() || receivedOn > date ||
        (record.internalDeadline && record.internalDeadline > date) || reason.length > 500 ||
        (previous && !reason)) return null;
    const confirmation = {
      id: generateId('limit'), date, receivedOn, sourceId, sourceName: source.name,
      actor: CURRENT_USER.name, actorId: CURRENT_USER.id, confirmedAt: new Date().toISOString(), reason
    };
    const event = {
      id: confirmation.id, title: previous ? '修订官方绝限' : '核定官方绝限', date: getToday(),
      actor: confirmation.actor, at: confirmation.confirmedAt, status: 'completed', sourceDocumentId: source.id,
      detail: [previous ? previous.date + ' → ' + date : date, source.name, reason].filter(Boolean).join(' · ')
    };
    const firm = shareSource && resolveCaseLawFirm(record);
    return casesCRUD.update(caseId, {
      officialDeadline: date, deadlineConfirmations: [...history, confirmation],
      timeline: [...(record.timeline || []), event],
      ...(firm?.status === 'active' ? {
        documents: record.documents.map(document => document.id === source.id
          ? { ...document, sharedWithFirmId: firm.id } : document)
      } : {})
    });
  }

  function addCaseDocument(caseId, document) {
    const record = casesCRUD.getById(caseId);
    if (!record || !document.id || !document.name) return null;
    const documents = record.documents || [];
    if (documents.some(item => item.id === document.id)) return null;
    const version = document.reviewSeriesId ? document.version
      : documents.filter(item => item.name === document.name && item.firmId === document.firmId).length + 1;
    const saved = { ...document, uploadDate: getToday(), version };
    const manual = saved.source === 'manual';
    const event = {
      id: 'tl-' + document.id, title: manual ? '归档文档' : '律所回传材料', date: saved.uploadDate,
      actor: manual ? CURRENT_USER.name : saved.submittedBy || saved.firmName, status: 'completed',
      ...(saved.submittedAt ? { at: saved.submittedAt, sourceDocumentId: saved.id } : {}),
      detail: saved.reviewSeriesId ? saved.name + ' · v' + version : saved.name
    };
    return casesCRUD.update(caseId, {
      documents: [...documents, saved], timeline: [...(record.timeline || []), event]
    }) ? saved : null;
  }

  function getLatestFirmSubmissions(record) {
    const firm = record && resolveCaseLawFirm(record);
    if (firm?.status !== 'active') return [];
    const documents = getCaseDocuments(record).filter(document => document.reviewSeriesId && document.firmId === firm.id);
    const newest = new Map();
    for (const document of documents) {
      const current = newest.get(document.reviewSeriesId);
      if (!current || current.version < document.version) newest.set(document.reviewSeriesId, document);
    }
    return [...newest.values()].sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  }

  function submitFirmDocument(caseId, document, previousId = '') {
    const record = casesCRUD.getById(caseId);
    const actor = getDemoActor();
    if (!record || record.enabled === false || (actor.firmId && !canOpenFirmCase(record))) return null;
    const firm = resolveCaseLawFirm(record);
    if (!firm || firm.status !== 'active' || !document.fileKey || !document.typeLabel) return null;
    const previous = previousId && getLatestFirmSubmissions(record).find(item => item.id === previousId);
    if (previousId && (!previous || previous.status !== 'returned' || previous.firmId !== firm.id)) return null;
    return addCaseDocument(caseId, {
      ...document, type: 'lawfirm', source: 'lawfirm-return', status: 'pending_review',
      firmId: firm.id, firmName: firm.name,
      submittedBy: actor.firmId ? actor.name : actor.name + '（代登记）',
      submittedById: actor.id, submittedAt: new Date().toISOString(),
      reviewSeriesId: previous ? previous.reviewSeriesId : document.id,
      previousVersionId: previous ? previous.id : '',
      version: previous ? previous.version + 1 : 1
    });
  }

  function reviewFirmDocument(caseId, documentId, outcome, value) {
    const record = casesCRUD.getById(caseId);
    if (!canReviewCase(record) || !['accepted', 'returned'].includes(outcome)) return null;
    const target = getLatestFirmSubmissions(record).find(document => document.id === documentId);
    const note = String(value || '').trim();
    if (!target || target.status !== 'pending_review' || (outcome === 'returned' && !note) || note.length > 500) return null;
    const review = { actor: CURRENT_USER.name, actorId: CURRENT_USER.id, at: new Date().toISOString(), note };
    const event = {
      id: 'review-' + target.id, title: outcome === 'accepted' ? '接收律所材料' : '退回律所材料',
      status: 'completed', date: getToday(), actor: review.actor, at: review.at, sourceDocumentId: target.id,
      detail: [target.name, 'v' + target.version, note].filter(Boolean).join(' · ')
    };
    const next = { ...target, status: outcome, review };
    return casesCRUD.update(caseId, {
      documents: record.documents.map(document => document.id === documentId ? next : document),
      timeline: [...(record.timeline || []), event]
    }) ? next : null;
  }

  function getCases(filters = {}) {
    let results = casesCRUD.getAll();

    if (filters.tab) {
      results = results.filter(c => c.type === (filters.tab === 'domestic' ? 'domestic' : 'overseas'));
    }
    if (filters.statusCode) {
      results = results.filter(c => c.statusCode === filters.statusCode);
    }
    if (filters.businessTypeCode) {
      results = results.filter(c => c.businessTypeCode === filters.businessTypeCode);
    }
    if (filters.search) {
      const s = filters.search.toLowerCase();
      results = results.filter(c =>
        c.id.toLowerCase().includes(s) ||
        c.brandName.toLowerCase().includes(s) ||
        c.businessType.includes(s)
      );
    }
    if (filters.deadlineWithin) {
      const days = parseInt(filters.deadlineWithin);
      results = results.filter(c => {
        if (!c.officialDeadline) return false;
        return isDeadlineWithin(c.officialDeadline, getToday(), days);
      });
    }
    if (filters.assignee) {
      results = results.filter(c => c.responsibleUserId === filters.assignee);
    }

    return results;
  }

  function getCaseStats() {
    const all = casesCRUD.getAll();
    return {
      total: all.length,
      examining: all.filter(c => c.statusCode === 'examining').length,
      defensePeriod: all.filter(c => c.statusCode === 'defense_period').length,
      registered: all.filter(c => c.statusCode === 'registered').length,
      rejected: all.filter(c => c.statusCode === 'rejected').length,
      deadlineThisWeek: all.filter(c => c.officialDeadline && isDeadlineWithin(c.officialDeadline, getToday(), 7)).length
    };
  }

  function batchSetCaseEnabled(ids, enabled) {
    const results = [...new Set(ids)].map(id => ({
      id,
      success: Boolean(casesCRUD.update(id, { enabled }))
    }));
    return {
      successCount: results.filter(result => result.success).length,
      failureCount: results.filter(result => !result.success).length,
      results
    };
  }

  const SEAL_STATES = Object.freeze({
    pending_approval: '待企业审批', approving: '企业审批中', sealed: '已登记盖章版',
    pending_confirm: '待律所确认', completed: '已完成'
  });
  const SEAL_DEMO = [
    ['TM-2026-0042', '驳回复审委托书.pdf', 'pending_approval'],
    ['TM-2026-0031', '异议答辩授权书.pdf', 'approving'],
    ['TM-2025-0156', '美国商标诉讼委托书.pdf', 'sealed'],
    ['TM-2025-0098', '续展申请书.pdf', 'pending_confirm'],
    ['TM-2026-0028', '不予注册复审委托书.pdf', 'completed'],
    ['TM-2025-0189', '马德里申请委托书.pdf', 'pending_approval'],
    ['TM-2026-0071', '撤三答辩委托书.pdf', 'sealed']
  ];

  function getSealRequests(caseId) {
    const stored = storageGet(STORAGE_KEYS.SEAL_REQUESTS);
    const rows = Array.isArray(stored) ? stored : SEAL_DEMO.map(([id, title, status], index) => ({
      id: 'SP-2026-' + String(index + 1).padStart(4, '0'), caseId: id, title, status,
      requester: CURRENT_USER.name, createdAt: '2026-05-0' + (8 - index),
      ...(status !== 'pending_approval' ? { reference: 'AP-2026-' + String(index + 1).padStart(4, '0') } : {}),
      ...(status === 'completed' ? { confirmNote: '已核对盖章版。' } : {})
    })).filter(row => casesCRUD.getById(row.caseId));
    return caseId ? rows.filter(row => row.caseId === caseId) : rows;
  }

  function createSealRequest({ caseId, title, purpose, documentId, attachment } = {}) {
    const record = casesCRUD.getById(caseId);
    title = String(title || '').trim();
    purpose = String(purpose || '').trim();
    const material = documentId ? (record?.documents || []).find(doc => doc.id === documentId) : null;
    if (!record || !title || title.length > 120 || purpose.length > 500 ||
      (documentId && !material) || (material && attachment) ||
      (attachment && (!attachment.fileKey || !attachment.name))) return null;
    const rows = getSealRequests();
    const today = getToday();
    const prefix = 'SP-' + today.slice(0, 4) + '-';
    const sequence = rows.reduce((max, row) => {
      const suffix = String(row.id).slice(prefix.length);
      return String(row.id).startsWith(prefix) && /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
    }, 0) + 1;
    const saved = {
      id: prefix + String(sequence).padStart(4, '0'), caseId, title, purpose,
      requester: CURRENT_USER.name, createdAt: today, status: 'pending_approval',
      source: material ? { documentId, name: material.name, fileKey: material.fileKey || '' } : attachment || null
    };
    return setEntity(STORAGE_KEYS.SEAL_REQUESTS, [...rows, saved]) ? saved : null;
  }

  function advanceSealRequest(id, expected, input = {}) {
    const rows = getSealRequests();
    const index = rows.findIndex(row => row.id === id && row.status === expected);
    if (index < 0) return null;
    const today = getToday();
    const reference = String(input.reference || '').trim();
    const note = String(input.note || '').trim();
    if (reference.length > 80 || note.length > 500) return null;
    const updates = {
      pending_approval: reference ? { reference, status: 'approving' } : null,
      approving: input.attachment?.fileKey && input.attachment.name
        ? { stamped: input.attachment, status: 'pending_confirm', sealedAt: today } : null,
      sealed: { status: 'pending_confirm' },
      pending_confirm: ['complete','return'].includes(input.decision)
        ? { confirmNote: note, confirmedAt: today, status: input.decision === 'complete' ? 'completed' : 'pending_approval' } : null
    };
    if (!Object.hasOwn(updates, expected) || !updates[expected]) return null;
    rows[index] = { ...rows[index], ...updates[expected], lastChangedAt: today, lastChangedBy: CURRENT_USER.name };
    return setEntity(STORAGE_KEYS.SEAL_REQUESTS, rows) ? rows[index] : null;
  }

  const COPY_DEMO = [
    ['TM-2026-0056', '王流程', '2026-04-28', true],
    ['TM-2026-0071', '流程管理部', '2026-04-25', false],
    ['TM-2025-0189', '李流程', '2026-04-20', false],
    ['TM-2026-0012', '赵法务', '2026-04-15', false]
  ];

  function caseCopyRecords() {
    const rows = storageGet(STORAGE_KEYS.CASE_COPIES);
    return Array.isArray(rows) ? rows : COPY_DEMO.map(([caseId, sender, copiedAt, following]) => ({
      caseId, sender, copiedAt, following, recipientId: CURRENT_USER.id, readAt: ''
    }));
  }

  function getCopiedCases() {
    return caseCopyRecords().filter(row => row.recipientId === CURRENT_USER.id)
      .map(row => ({ ...row, record: casesCRUD.getById(row.caseId) })).filter(row => row.record);
  }

  function updateCaseCopy(caseId, field, value) {
    if (!casesCRUD.getById(caseId)) return null;
    const rows = caseCopyRecords();
    const index = rows.findIndex(row => row.caseId === caseId && row.recipientId === CURRENT_USER.id);
    if (index < 0) return null;
    const current = rows[index];
    if (current[field] === value || (field === 'readAt' && current.readAt)) return current;
    rows[index] = { ...current, [field]: value };
    return setEntity(STORAGE_KEYS.CASE_COPIES, rows) ? rows[index] : null;
  }

  // ==================== 品牌相关 ====================
  const brandsCRUD = createCRUD(STORAGE_KEYS.BRANDS);

  function getBrandCases(brandId) {
    const brands = brandsCRUD.getAll();
    const brand = brands.find(item => item.id === brandId);
    if (!brand) return [];
    const normalize = value => String(value || '').trim().toLocaleLowerCase('zh-CN');
    const name = normalize(brand.name);
    const uniqueName = name && brands.filter(item => normalize(item.name) === name).length === 1;
    return getCases().filter(record => record.brandId
      ? record.brandId === brand.id
      : uniqueName && normalize(record.brandName) === name);
  }

  const AUTHORIZATION_DEMO = [
    ['external', 'yunzhi', '品牌管理部', '深圳云智科技有限公司', '产品包装、官网展示、线下门店物料', ['中国', '欧盟'], 'pending'],
    ['external', 'zhilian', '海外市场部', 'Horizon Tech Inc.', '海外展会宣传册、产品说明书', ['美国', '日本'], 'reviewing'],
    ['external', 'haiyi', '产品研发部', '北京海翼出行科技有限公司', '智能出行产品线品牌联名', ['中国'], 'approved'],
    ['external', 'xinglian', '法务部', '深圳星联通信有限公司', '卫星通信设备外包装', ['中国', '美国', '欧盟'], 'rejected'],
    ['external', 'yuedong', '品牌管理部', '上海悦动服饰有限公司', '运动服饰联名款吊牌、包装盒', ['中国', '韩国'], 'pending'],
    ['internal', 'yunzhi', '人力资源部', '小米集团人力资源部', '员工工牌、内部培训资料', ['中国'], 'approved'],
    ['internal', 'zhilian', '行政部', '小米集团行政部', '办公区域标识、会议室命名', ['中国'], 'reviewing'],
    ['internal', 'haiyi', '财务部', '小米集团财务部', '年度财报封面、内部演示文稿', ['中国'], 'pending'],
    ['internal', 'xinglian', '知识产权部', '小米集团知识产权部', '内部专利墙展示、技术评审材料', ['中国'], 'rejected'],
    ['internal', 'yuedong', '市场部', '小米集团市场部', '内部活动策划、员工运动会物料', ['中国'], 'pending']
  ];

  const LICENSE_PREFIX = Object.freeze({ external: 'AE', internal: 'AI' });

  function demoBrandAuthorizations() {
    const ids = new Set(brandsCRUD.getAll().map(record => record.id));
    return AUTHORIZATION_DEMO.map(([kind, brandId, department, holder, purpose, territories, status], index) => {
      const number = index % 5 + 1;
      return {
        id: LICENSE_PREFIX[kind] + '-2026-' + String(number).padStart(4, '0'),
        kind, brandId, department, holder, purpose, territories: [...territories], status,
        startDate: '2026-' + String(number + 5).padStart(2, '0') + '-01',
        endDate: ['2027-05-31', '2027-06-30', '2027-07-31', '2027-08-31', '2027-09-30'][number - 1],
        createdAt: '2026-05-0' + number, caseId: '', needsCertificate: kind === 'external' && number !== 3,
        ...(status === 'approved' || status === 'rejected' ? {
          reviewedBy: CURRENT_USER.name, reviewedAt: '2026-05-0' + number,
          reviewNote: status === 'approved' ? '同意在登记范围内使用。' : '请缩小使用范围后重新申请。'
        } : {})
      };
    }).filter(record => ids.has(record.brandId));
  }

  function getBrandAuthorizations(kind) {
    const stored = storageGet(STORAGE_KEYS.BRAND_AUTHORIZATIONS);
    const records = Array.isArray(stored) ? stored : demoBrandAuthorizations();
    return kind ? records.filter(record => record.kind === kind) : records;
  }

  function createBrandAuthorization(kind, values) {
    if (!Object.hasOwn(LICENSE_PREFIX, kind) || !values) return null;
    const field = key => String(values[key] ?? '').trim();
    const brandId = field('brandId');
    const caseId = field('caseId');
    const holder = field('holder');
    const department = field('department');
    const purpose = field('purpose');
    const startDate = field('startDate');
    const endDate = field('endDate');
    const territories = [...new Set(field('territories').split(/[、，,；;]+/).map(value => value.trim()).filter(Boolean))];
    const term = daysBetween(startDate, endDate);

    if (!brandsCRUD.getById(brandId) || (caseId && !getBrandCases(brandId).some(record => record.id === caseId)) ||
      !holder || holder.length > 120 || !department || department.length > 80 ||
      !purpose || purpose.length > 500 || !territories.length || territories.length > 20 ||
      territories.join('、').length > 140 || !Number.isFinite(term) || term < 0) return null;

    const records = getBrandAuthorizations();
    const today = getToday();
    const prefix = LICENSE_PREFIX[kind] + '-' + today.slice(0, 4) + '-';
    const next = records.reduce((max, record) => {
      const suffix = String(record.id).slice(prefix.length);
      return String(record.id).startsWith(prefix) && /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
    }, 0) + 1;
    const record = {
      id: prefix + String(next).padStart(4, '0'), kind, brandId, caseId, department, holder, purpose,
      territories, startDate, endDate, status: 'pending', createdAt: today, createdBy: CURRENT_USER.name,
      reference: field('reference').slice(0, 80), needsCertificate: values.needsCertificate === true
    };
    return setEntity(STORAGE_KEYS.BRAND_AUTHORIZATIONS, [...records, record]) ? record : null;
  }

  function reviewBrandAuthorization(kind, id, status, opinion) {
    const reviewNote = String(opinion || '').trim();
    if (!['approved', 'rejected'].includes(status) || !reviewNote || reviewNote.length > 500) return null;
    const records = getBrandAuthorizations();
    const index = records.findIndex(record => record.id === id && record.kind === kind);
    if (index === -1 || !['pending', 'reviewing'].includes(records[index].status)) return null;
    records[index] = { ...records[index], status, reviewNote, reviewedAt: getToday(), reviewedBy: CURRENT_USER.name };
    return setEntity(STORAGE_KEYS.BRAND_AUTHORIZATIONS, records) ? records[index] : null;
  }

  function getBrandMatrix() {
    const brands = brandsCRUD.getAll();
    const matrix = {};
    brands.forEach(brand => {
      matrix[brand.id] = {};
      for (let i = 1; i <= 45; i++) {
        const cls = brand.classMatrix?.[String(i)];
        if (cls) {
          matrix[brand.id][i] = cls.status;
        } else {
          matrix[brand.id][i] = 'gap';
        }
      }
    });
    return { brands, matrix };
  }

  function getGapAnalysis() {
    const brands = brandsCRUD.getAll();
    const gaps = [];
    brands.forEach(brand => {
      for (let i = 1; i <= 45; i++) {
        const cls = brand.classMatrix?.[String(i)];
        if (!cls || cls.status === 'gap') {
          const isCore = [9, 35, 38, 42].includes(i);
          gaps.push({
            brandId: brand.id,
            brandName: brand.name,
            classNo: i,
            className: NICE_CLASS_NAMES[i],
            priority: isCore ? 'high' : 'medium',
            reason: isCore ? `核心类别，当前未注册，建议优先补注` : `防御性注册建议`
          });
        }
      }
    });
    return gaps.sort((a, b) => (a.priority === 'high' ? -1 : 1));
  }

  // ==================== 待办相关 ====================
  const todosCRUD = createCRUD(STORAGE_KEYS.TODOS);

  function getTodosByDeadline() {
    return todosCRUD.getAll().filter(t => t.status === 'pending').sort((a, b) => {
      return new Date(a.deadline) - new Date(b.deadline);
    });
  }

  function taskActivity(task, action, note) {
    return [...(task.activity || []), {
      id: generateId('task-log'), action, title: task.title, actor: CURRENT_USER.name,
      date: getToday(), at: new Date().toISOString(), note
    }];
  }

  function completeTodo(id, note) {
    const task = todosCRUD.getById(id);
    if (!task || getDemoActor().firmId) return null;
    if (task.status === 'completed') return task;
    const completionNote = note === undefined ? task.note || '' : note;
    return todosCRUD.update(id, {
      note: completionNote, activity: taskActivity(task, 'completed', completionNote),
      status: 'completed', statusLabel: '已完成', completedAt: getToday(),
      completedTimestamp: new Date().toISOString(), completedById: CURRENT_USER.id, completedBy: CURRENT_USER.name
    });
  }

  function reopenTodo(id) {
    const task = todosCRUD.getById(id);
    if (task?.status !== 'completed' || getDemoActor().firmId) return null;
    return todosCRUD.update(id, {
      status: 'pending', statusLabel: '待处理', completedAt: '', completedTimestamp: '', completedById: '', completedBy: '',
      activity: taskActivity(task, 'reopened', task.note || '')
    });
  }

  // ==================== 费用相关 ====================
  const feesCRUD = createCRUD(STORAGE_KEYS.FEES);
  const feeAppsCRUD = createCRUD(STORAGE_KEYS.FEE_APPS);

  const reportsCRUD = createCRUD(STORAGE_KEYS.REPORTS);
  const FEE_APPLICATION_TYPES = Object.freeze({ budget: '预算申请', reimburse: '费用报销', supplement: '追加预算', advance: '预付款申请' });
  const FEE_TYPES = Object.freeze(['代理费', '官费', '翻译费', '公证认证费', '差旅费', '其他']);
  const FEE_CURRENCIES = Object.freeze(['CNY', 'USD', 'EUR', 'JPY']);
  const REPORT_TYPES = Object.freeze({ overview: '商标全局概览报告', risk: '品牌风险分析报告', fee: '费用管理分析报告', firm: '律所绩效评估报告' });
  const ANNUAL_BUDGET = 2800000;

  function amountInMinorUnits(value, currency) {
    const amount = String(value ?? '').trim();
    const pattern = currency === 'JPY' ? /^\d{1,8}$/ : /^\d{1,8}(?:\.\d{1,2})?$/;
    return pattern.test(amount) ? Math.round(Number(amount) * 100) : 0;
  }

  function submitFeeApplication({ title, type, currency, caseId, department, description, items }) {
    title = String(title || '').trim();
    if (!title || title.length > 100 || !Object.hasOwn(FEE_APPLICATION_TYPES, type) ||
        !FEE_CURRENCIES.includes(currency) || !Array.isArray(items) || !items.length || items.length > 20) return null;
    const linked = caseId ? casesCRUD.getById(caseId) : null;
    if (caseId && !linked) return null;
    const details = items.map(item => ({ type: item.type, note: String(item.note || '').trim().slice(0, 120), cents: amountInMinorUnits(item.amount, currency) }));
    if (details.some(item => !FEE_TYPES.includes(item.type) || item.cents <= 0)) return null;
    const prefix = 'FA-' + getToday().slice(0, 4) + '-';
    const next = feeAppsCRUD.getAll().reduce((max, app) => {
      const suffix = String(app.id).slice(prefix.length);
      return String(app.id).startsWith(prefix) && /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
    }, 0) + 1;
    department = String(department || '知识产权部').trim().slice(0, 60);
    const now = new Date().toISOString();
    return feeAppsCRUD.create({
      id: prefix + String(next).padStart(4, '0'), title, applicationType: type,
      caseId: linked?.id || null, caseName: linked?.brandName || null, firmName: linked?.lawFirmName || '',
      applicant: CURRENT_USER.name, applicantDept: department, currency,
      amount: details.reduce((total, item) => total + item.cents, 0) / 100,
      items: details.map(({ type, note, cents }) => ({ type, typeLabel: type, note, amount: cents / 100 })),
      description: String(description || '').trim().slice(0, 500),
      status: 'pending', statusLabel: '待审批', submittedAt: now,
      flow: [
        { level: 1, role: '提交申请', name: CURRENT_USER.name, dept: department, status: 'completed', actionAt: now },
        { level: 2, role: '部门审批', dept: department, status: 'current', actionAt: null },
        { level: 3, role: '财务审批', dept: '财务部', status: 'pending', actionAt: null }
      ]
    });
  }

  function amountByCurrency(records, amount = record => record.amount) {
    const totals = new Map();
    for (const record of records) {
      const currency = record.currency || 'CNY';
      const cents = Math.round(Number(amount(record)) * 100);
      if (Number.isFinite(cents)) totals.set(currency, (totals.get(currency) || 0) + cents);
    }
    return [...totals].map(([currency, cents]) => ({ currency, amount: cents / 100 }));
  }

  const feeLedgerDate = fee => String(fee.paidAt || fee.createdAt || '').slice(0, 10);

  function getFinanceOverview() {
    const today = getToday();
    const year = today.slice(0, 4);
    const elapsed = Number(today.slice(5, 7));
    const pending = feeAppsCRUD.getAll().filter(app => app.status === 'pending');
    const paid = feesCRUD.getAll().filter(fee => fee.status === 'paid' && feeLedgerDate(fee).startsWith(year + '-') && feeLedgerDate(fee) <= today &&
      (fee.currency || 'CNY') === 'CNY');
    let cumulative = 0;
    const monthData = Array.from({ length: elapsed }, (_, index) => {
      const month = index + 1;
      const prefix = year + '-' + String(month).padStart(2, '0') + '-';
      const cents = paid.filter(fee => feeLedgerDate(fee).startsWith(prefix))
        .reduce((sum, fee) => sum + Math.round(Number(fee.paid ?? fee.amount) * 100), 0);
      cumulative += cents;
      return { month, amount: cents / 100, cumulative: cumulative / 100, budget: ANNUAL_BUDGET / 12 };
    });
    const quarterData = [];
    for (let index = 0; index < monthData.length; index += 3) {
      const slice = monthData.slice(index, index + 3);
      quarterData.push({
        label: '第 ' + (index / 3 + 1) + ' 季度',
        amount: slice.reduce((sum, month) => sum + Math.round(month.amount * 100), 0) / 100,
        budget: slice.length * ANNUAL_BUDGET / 12
      });
    }
    const totalSpent = cumulative / 100;
    return {
      year, annualBudget: ANNUAL_BUDGET, totalSpent, remaining: ANNUAL_BUDGET - totalSpent,
      executionRate: totalSpent / ANNUAL_BUDGET * 100, pendingCount: pending.length,
      pendingTotals: amountByCurrency(pending), monthData, quarterData
    };
  }

  function createManagementReport({ type, period = 'all', from = '', to = '' }) {
    if (!Object.hasOwn(REPORT_TYPES, type)) return null;
    const today = getToday();
    if (period === 'year') {
      from = today.slice(0, 4) + '-01-01';
      to = today;
    } else if (period === 'month') {
      from = today.slice(0, 7) + '-01';
      to = today;
    } else if (period === 'all') {
      from = to = '';
    } else if (period !== 'custom' || !Number.isFinite(daysBetween(from, to)) || from > to) {
      return null;
    }
    const inRange = date => !from || (date && date.slice(0, 10) >= from && date.slice(0, 10) <= to);
    const cases = getCases().filter(record => inRange(record.createdAt || record.applicationDate));
    const alerts = monitorResultsCRUD.getAll().filter(record => inRange(record.monitorDate));
    const apps = feeAppsCRUD.getAll().filter(record => inRange(record.createdAt));
    const bills = feesCRUD.getAll().filter(record => inRange(feeLedgerDate(record)));
    const firms = lawFirmsCRUD.getAll().map(firm => ({
      id: firm.id, name: firm.name, rating: firm.rating, responseTime: firm.responseTimeFormatted,
      cases: getLawFirmCases(firm.id, cases).length
    })).filter(firm => period === 'all' || firm.cases > 0);
    const snapshot = {
      caseCount: cases.length,
      jurisdictionCount: new Set(cases.map(record => record.country).filter(Boolean)).size,
      upcomingCount: cases.filter(record => isDeadlineWithin(record.officialDeadline, today, 7)).length,
      cases: cases.map(({ id, brandName, country, status, officialDeadline }) => ({ id, brandName, country, status, officialDeadline })),
      alerts: alerts.map(({ id, matchedName, keyword, riskLevel, monitorDate }) => ({ id, matchedName, keyword, riskLevel, monitorDate })),
      applications: apps.map(({ id, title, status, amount, currency, createdAt }) => ({ id, title, status, amount, currency, createdAt })),
      pendingTotals: amountByCurrency(apps.filter(app => app.status === 'pending')),
      paidTotals: amountByCurrency(bills.filter(fee => fee.status === 'paid'), fee => fee.paid ?? fee.amount),
      billCount: bills.length, firms
    };
    return reportsCRUD.create({
      id: generateId('RPT'), title: REPORT_TYPES[type], type, period, from, to,
      generatedAt: new Date().toISOString(), snapshot
    });
  }

  function getFeeStats() {
    const fees = feesCRUD.getAll();
    const apps = feeAppsCRUD.getAll();
    const annualBudget = ANNUAL_BUDGET;
    const totalSpent = fees.filter(f => f.status === 'paid').reduce((s, f) => s + f.amount, 0);
    const totalPending = apps.filter(a => a.status === 'pending').reduce((s, a) => s + a.amount, 0);
    const remaining = annualBudget - totalSpent;
    const yearProgress = (new Date().getMonth() + 1) / 12;
    const budgetProgress = totalSpent / annualBudget;
    let executionStatus = 'normal';
    if (budgetProgress > yearProgress + 0.05) executionStatus = 'ahead';
    else if (budgetProgress < yearProgress - 0.05) executionStatus = 'behind';

    return {
      annualBudget,
      totalSpent,
      totalPending,
      remaining,
      executionRate: Math.round((totalSpent / annualBudget) * 100),
      yearProgress: Math.round(yearProgress * 100),
      executionStatus
    };
  }

  // ==================== 律所相关 ====================
  const lawFirmsCRUD = createCRUD(STORAGE_KEYS.LAW_FIRMS);

  const normalizeFirmName = value => String(value || '').trim().normalize('NFKC').toLocaleLowerCase('zh-CN');
  const firmNames = firm => [firm.name, ...(firm.formerNames || [])].map(normalizeFirmName);

  function resolveCaseLawFirm(record, firms = lawFirmsCRUD.getAll()) {
    if (record.lawFirmId) return firms.find(firm => firm.id === record.lawFirmId);
    const name = normalizeFirmName(record.lawFirmName);
    if (!name) return undefined;
    const matches = firms.filter(firm => firmNames(firm).includes(name));
    return matches.length === 1 ? matches[0] : undefined;
  }

  function getLawFirmCases(id, records = getCases()) {
    const firms = lawFirmsCRUD.getAll();
    if (!firms.some(firm => firm.id === id)) return [];
    return records.filter(record => resolveCaseLawFirm(record, firms)?.id === id);
  }

  function saveLawFirmProfile(id, values) {
    const name = String(values.name || '').trim();
    const renewDate = String(values.renewDate || '');
    if (!name || name.length > 100 || !['active', 'paused'].includes(values.status) ||
        (renewDate && !Number.isFinite(daysBetween(renewDate, renewDate)))) return null;
    const firms = lawFirmsCRUD.getAll();
    const firm = firms.find(record => record.id === id);
    if (id && !firm) return null;
    if (firms.some(record => record.id !== id && firmNames(record).includes(normalizeFirmName(name)))) return null;

    const profile = {
      name, status: values.status, renewDate,
      contact: String(values.contact || '').trim().slice(0, 80),
      email: String(values.email || '').trim().slice(0, 150),
      feeRange: String(values.feeRange || '').trim().slice(0, 80)
    };
    if (!firm) return lawFirmsCRUD.create({ id: generateId('firm'), ...profile, casesCount: 0, reviews: [], expertise: {} });
    const formerNames = [...new Set([...(firm.formerNames || []), firm.name])].filter(alias => normalizeFirmName(alias) !== normalizeFirmName(name));
    return lawFirmsCRUD.update(id, { ...profile, formerNames });
  }

  function getLawFirmStats() {
    const firms = lawFirmsCRUD.getAll();
    return {
      total: firms.length,
      activeCases: firms.reduce((s, f) => s + f.casesCount, 0),
      avgRating: (firms.reduce((s, f) => s + f.rating, 0) / firms.length).toFixed(1),
      pendingReplies: 7 // 可从消息数据计算
    };
  }

  // ==================== 监测相关 ====================
  const monitorResultsCRUD = createCRUD(STORAGE_KEYS.MONITOR_RESULTS);

  function getMonitorTodo(resultId) {
    return todosCRUD.getAll().find(task => task.sourceMonitorResultId === resultId) || null;
  }

  function createMonitorTodo(resultId, { caseId = '', deadline = '' } = {}) {
    const result = monitorResultsCRUD.getById(resultId);
    if (!result) return null;
    const existing = getMonitorTodo(resultId);
    if (existing) return existing;
    const related = caseId ? casesCRUD.getById(caseId) : null;
    if (caseId && !related) return null;
    if (deadline && !Number.isFinite(daysBetween(getToday(), deadline))) return null;
    const type = '风险评估';
    return todosCRUD.create({
      id: 'todo-monitor-' + result.id,
      title: '复核监测预警 · ' + result.matchedName,
      sourceMonitorResultId: result.id, caseId: related?.id || null, caseName: related?.brandName || null,
      type, typeLabel: type, priority: result.riskLevel === 'high' ? 'high' : 'medium',
      deadline, assignee: CURRENT_USER.name, status: 'pending', statusLabel: '待处理',
      description: [
        '监测关键词：' + result.keyword, '近似商标：' + result.matchedName,
        '申请号：' + (result.appNo || '未登记'),
        result.niceClass ? '尼斯分类：第 ' + result.niceClass + ' 类' : ''
      ].filter(Boolean).join(' · ')
    });
  }

  function getMonitorStats() {
    const results = monitorResultsCRUD.getAll();
    return {
      taskCount: getEntity(STORAGE_KEYS.MONITOR_TASKS).length,
      todayMatches: results.filter(r => r.monitorDate === getToday()).length,
      highRiskCount: results.filter(r => r.riskLevel === 'high' && r.status === 'unhandled').length,
      handledCount: results.filter(r => r.status !== 'unhandled').length
    };
  }

  // ==================== 通知相关 ====================
  const notificationsCRUD = createCRUD(STORAGE_KEYS.NOTIFICATIONS);

  function getUnreadCount() {
    return notificationsCRUD.query({ isRead: false }).length;
  }

  function markAllNotificationsRead() {
    const items = notificationsCRUD.getAll();
    items.forEach(n => n.isRead = true);
    setEntity(STORAGE_KEYS.NOTIFICATIONS, items);
  }

  // ==================== 近期动态 ====================
  const activitiesCRUD = createCRUD(STORAGE_KEYS.ACTIVITIES);

  // ==================== 用户偏好 ====================
  function getUserPrefs() {
    return storageGet(STORAGE_KEYS.USER_PREFS) || { columnSettings: {}, searchHistory: [], lastVisited: {} };
  }

  function setColumnSettings(page, columns) {
    const prefs = getUserPrefs();
    prefs.columnSettings[page] = columns;
    storageSet(STORAGE_KEYS.USER_PREFS, prefs);
  }

  function getColumnSettings(page) {
    return getUserPrefs().columnSettings[page] || null;
  }

  // ==================== 草稿自动保存 ====================
  function saveDraft(key, data) {
    const drafts = storageGet(STORAGE_KEYS.DRAFTS) || {};
    drafts[key] = { data, savedAt: new Date().toISOString() };
    return storageSet(STORAGE_KEYS.DRAFTS, drafts);
  }

  function isCaseDraftId(key) {
    return key === 'workbench-case-create' || /^case-draft-[a-z0-9-]+$/i.test(key || '');
  }

  function getCaseDrafts() {
    const drafts = storageGet(STORAGE_KEYS.DRAFTS) || {};
    const submitted = new Set(casesCRUD.getAll().map(record => record.sourceDraftId));
    return Object.entries(drafts)
      .filter(([id, draft]) => isCaseDraftId(id) && draft?.data && !submitted.has(id))
      .map(([id, draft]) => ({ ...draft, id }));
  }

  function getCaseFromDraft(id) {
    if (!isCaseDraftId(id)) return null;
    return casesCRUD.getAll().find(record => record.sourceDraftId === id) || null;
  }

  function createCaseFromDraft(id, record) {
    const existing = getCaseFromDraft(id);
    if (existing) return existing;
    if (!isCaseDraftId(id) || !getDraft(id)) return null;
    const saved = casesCRUD.create({ ...record, sourceDraftId: id });
    if (saved) clearDraft(id);
    return saved;
  }

  function demoPersonalRecords(cases, todos, drafts) {
    function daysAgo(days) {
      const date = new Date(getToday() + 'T04:00:00Z');
      date.setUTCDate(date.getUTCDate() - days);
      return date.toISOString();
    }
    const nextDrafts = { ...drafts };
    const examples = [
      ['case-draft-demo-aurora', daysAgo(0), { brandName: '极光', applicant: '北京极光智能科技有限公司', country: '中国', businessTypeCode: 'new_apply', niceClasses: '9、42', goodsServices: '可下载的应用软件、软件即服务（SaaS）' }],
      ['case-draft-demo-farshore', daysAgo(2), { brandName: '远汐', applicant: '深圳远汐科技有限公司', country: '欧盟', businessTypeCode: 'new_apply', niceClasses: '9', goodsServices: '智能家居控制设备' }]
    ];
    for (const [id, savedAt, data] of examples) {
      if (Object.hasOwn(nextDrafts, id) || cases.some(record => record.sourceDraftId === id)) continue;
      nextDrafts[id] = { savedAt, data: { ...data, responsibleUserId: CURRENT_USER.id, statusCode: 'preparing' } };
    }

    const nextTodos = [...todos];
    const history = [
      ['todo-demo-completed-evidence', 'TM-2026-0042', 1, '云智使用证据初核', '证据管理', '已核对发票、带标商品图片与对应日期，供复审材料引用。'],
      ['todo-demo-completed-review', 'TM-2026-0031', 3, '智联异议答辩材料归档', '文件审阅', '已整理答辩底稿及附件清单。']
    ];
    for (const [id, caseId, days, title, type, note] of history) {
      const record = cases.find(item => item.id === caseId);
      if (!record || nextTodos.some(task => task.id === id)) continue;
      const timestamp = daysAgo(days);
      nextTodos.push({
        id, caseId, caseName: record.brandName, title, type, typeLabel: type, priority: 'normal',
        status: 'completed', statusLabel: '已完成', assignee: CURRENT_USER.name,
        completedById: CURRENT_USER.id, completedBy: CURRENT_USER.name,
        completedAt: timestamp.slice(0, 10), completedTimestamp: timestamp, note
      });
    }
    return { todos: nextTodos, drafts: nextDrafts };
  }

  function getDraft(key) {
    const drafts = storageGet(STORAGE_KEYS.DRAFTS) || {};
    return drafts[key] || null;
  }

  function clearDraft(key) {
    const drafts = storageGet(STORAGE_KEYS.DRAFTS) || {};
    delete drafts[key];
    return storageSet(STORAGE_KEYS.DRAFTS, drafts);
  }

  // ==================== 导出接口 ====================
  return {
    // 初始化
    init,
    seedData,

    // 常量
    NICE_CLASS_NAMES,
    STATUS_MAP,
    CURRENT_USER,
    getDemoActor,
    setDemoRole,
    FEE_APPLICATION_TYPES,
    FEE_TYPES,
    FEE_CURRENCIES,
    REPORT_TYPES,
    STAFF_ROLES,
    STAFF_STORAGE_KEY: STORAGE_KEYS.STAFF,
    getStaff,
    setStaffRole,

    // 工具
    generateId,
    getToday,
    daysBetween,
    getDeadlineBucket,
    isDeadlineWithin,

    // 案件
    getCases,
    getCaseById: casesCRUD.getById,
    createCase: casesCRUD.create,
    createCaseFromDraft,
    getCaseFromDraft,
    getCaseDrafts,
    nextCaseNumber,
    addCaseDocument,
    canReviewCase,
    canOpenFirmCase,
    getCaseDocuments,
    getDeadlineSources,
    getOfficialDeadline,
    confirmOfficialDeadline,
    getLatestFirmSubmissions,
    submitFirmDocument,
    reviewFirmDocument,
    updateCase: casesCRUD.update,
    deleteCase: casesCRUD.delete,
    batchSetCaseEnabled,
    getCaseStats,
    SEAL_STATES,
    getSealRequests,
    createSealRequest,
    advanceSealRequest,
    getCopiedCases,
    markCaseCopyRead: caseId => updateCaseCopy(caseId, 'readAt', getToday()),
    setCaseCopyFollowing: (caseId, following) => updateCaseCopy(caseId, 'following', Boolean(following)),

    // 品牌
    getBrands: brandsCRUD.getAll,
    getBrandById: brandsCRUD.getById,
    createBrand: brandsCRUD.create,
    getBrandCases,
    getBrandMatrix,
    getGapAnalysis,
    getBrandAuthorizations,
    createBrandAuthorization,
    reviewBrandAuthorization,
    updateBrand: brandsCRUD.update,

    // 待办
    getTodos: todosCRUD.getAll,
    getTodosByDeadline,
    getTodoById: todosCRUD.getById,
    createTodo: todosCRUD.create,
    updateTodo: todosCRUD.update,
    completeTodo,
    reopenTodo,
    deleteTodo: todosCRUD.delete,

    // 费用
    getFees: feesCRUD.getAll,
    getFeeById: feesCRUD.getById,
    createFee: feesCRUD.create,
    getFeeStats,
    getFinanceOverview,
    amountInMinorUnits,
    amountByCurrency,
    submitFeeApplication,
    createManagementReport,
    getManagementReport: reportsCRUD.getById,
    getFeeApplications: feeAppsCRUD.getAll,
    getFeeAppById: feeAppsCRUD.getById,
    createFeeApplication: feeAppsCRUD.create,
    updateFeeApplication: feeAppsCRUD.update,
    approveFeeApplication: (id, level) => {
      const app = feeAppsCRUD.getById(id);
      if (!app) return null;
      const flow = app.flow.map(f => {
        if (f.level === level) return { ...f, status: 'completed', actionAt: new Date().toISOString() };
        if (f.level === level + 1) return { ...f, status: 'current' };
        return f;
      });
      const allCompleted = flow.every(f => f.status === 'completed');
      return feeAppsCRUD.update(id, { flow, status: allCompleted ? 'approved' : app.status });
    },

    // 律所
    getLawFirms: lawFirmsCRUD.getAll,
    getLawFirmById: lawFirmsCRUD.getById,
    getLawFirmStats,
    getLawFirmCases,
    resolveCaseLawFirm,
    saveLawFirmProfile,
    rateLawFirm: (id, score, comment) => {
      const firm = lawFirmsCRUD.getById(id);
      if (!firm) return null;
      const reviews = firm.reviews || [];
      reviews.push({ rating: score, text: comment, author: 'Missy', date: getToday() });
      const newRating = (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1);
      return lawFirmsCRUD.update(id, { rating: parseFloat(newRating), reviews });
    },

    // 监测
    getMonitorTasks: () => getEntity(STORAGE_KEYS.MONITOR_TASKS),
    getMonitorResults: monitorResultsCRUD.getAll,
    getMonitorResultById: monitorResultsCRUD.getById,
    getMonitorStats,
    getMonitorTodo,
    createMonitorTodo,
    handleMonitorResult: (id, action) => {
      const statusMap = { oppose: 'opposed', negotiate: 'negotiating', watch: 'watching' };
      return monitorResultsCRUD.update(id, { status: statusMap[action] || 'handled' });
    },

    // 通知
    getNotifications: notificationsCRUD.getAll,
    getUnreadNotifications: () => notificationsCRUD.query({ isRead: false }),
    getUnreadCount,
    markNotificationRead: (id) => notificationsCRUD.update(id, { isRead: true }),
    markAllNotificationsRead,
    createNotification: notificationsCRUD.create,

    // 动态
    getActivities: () => activitiesCRUD.getAll().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),

    // 用户偏好
    getUserPrefs,
    setColumnSettings,
    getColumnSettings,

    // 草稿
    saveDraft,
    getDraft,
    clearDraft,

    // 通用
    getEntity,
    setEntity,
    storageGet,
    storageSet
  };
})();

// 自动初始化
if (typeof window !== 'undefined') {
  window.DataService = DataService;
  document.addEventListener('DOMContentLoaded', () => {
    DataService.init();
  });
}

// 兼容模块导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = DataService;
}
