# 奇门遁甲排盘系统

基于 Node.js 的时家转盘奇门排盘系统：排好盘，一键复制给 AI 分析。

## 功能特点

- **实时排盘** - 按访客所在时区的当前时间起局，也可指定任意时间
- **三种定局法** - 默认茅山法（交节即上元，满六十时辰换元），可选拆补法、置闰法
- **完整要素** - 地盘、天盘、八门、九星、八神、暗干、空亡、驿马，中五宫寄干随天禽转动
- **盘面注释** - 逐宫写明星、门、神、干的通行含义，标出全盘格局
- **交给 AI 解盘** - 写下想问的事，一键复制盘面和看盘要求，粘贴到任意 AI 对话里

## 预览

访问在线演示：[qm.qfdk.me](https://qm.qfdk.me)

## 快速开始

### 安装

```bash
git clone https://github.com/qfdk/qimen.git
cd qimen
pnpm install
```

### 运行

```bash
pnpm start
```

浏览器访问 `http://localhost:3000`

### 测试

```bash
pnpm test
```

## Docker 部署

```bash
# 构建镜像
docker build -t qimen .

# 运行容器
docker run -p 3000:3000 qimen
```

## 技术栈

| 类型 | 技术 |
|------|------|
| 后端 | Node.js + Express |
| 模板 | EJS |
| 前端 | HTML + CSS + JavaScript |
| 历法 | lunar-javascript |

## 项目结构

```
qimen/
├── app.js                      # 应用入口（Express 服务）
├── lib/
│   ├── qimen.js                # 排盘主流程
│   ├── dingju.js               # 定局（茅山、拆补、置闰）
│   ├── dipan.js                # 地盘与暗干
│   ├── jiuxing.js              # 天盘干与九星
│   ├── bamen.js                # 八门
│   ├── bashen.js               # 八神
│   ├── jieduan.js              # 盘面注释与格局
│   ├── keying.js               # 十干克应表
│   ├── pro.js                  # 专业模式登录
│   ├── ganzhi.js               # 六十甲子工具
│   ├── localtime.js            # 访客时区
│   └── constants.js            # 常量定义
├── views/                      # 页面模板
│   ├── index.html              # 主页面
│   ├── askAi.ejs               # 复制盘面给 AI
│   └── standardGongTemplate.ejs # 单宫模板
├── public/                     # 静态资源
│   ├── css/                    # 样式
│   └── js/                     # 脚本
├── test/                       # 单元测试
│   ├── paipan.test.js          # 排盘基准盘
│   ├── dingju.test.js          # 定局、换柱与中五宫古例
│   ├── jieduan.test.js         # 盘面注释与格局
│   ├── localtime.test.js       # 访客时区
│   └── app.test.js             # 页面、接口与复制文本
└── Dockerfile                  # 容器构建
```

## 奇门基础

### 阴阳遁局数

**阳遁歌诀：**
```
冬至、惊蛰一七四，小寒二八五，
大寒、春分三九六，雨水九六三，
清明、立夏四一七，立春八五二，
谷雨、小满五二八，芒种六三九。
```

**阴遁歌诀：**
```
夏至、白露九三六，小暑八二五，
大暑、秋分七一四，立秋二五八，
寒露、立冬六九三，处暑一四七，
霜降、小雪五八二，大雪四七一。
```

### 排盘步骤

1. 确定节气与三元（上元/中元/下元）
2. 确定阴阳遁与局数
3. 排布地盘天干地支
4. 确定值符、值使
5. 排布天盘九星
6. 排布八门
7. 排布八神

### 规则取舍

- 年柱、月柱以交节时刻换，日柱以 23 点换。
- 中五宫默认阳遁寄艮八、阴遁寄坤二，可选一律寄坤二；旬首在中五时，值符为天禽，值使为所寄之宫的门（生门或死门），自中五起数。
- 六仪击刑看天盘六仪加临之宫。三奇入墓取乙坤、乙乾、丙乾、丁艮。
- 空亡、驿马以日柱查。一宫含二支而只空其一时，宫中地盘干与空支阴阳相同才算空。
- 九星吉凶与月令旺衰依《烟波钓叟歌》。
- 本项目只排盘和注释，不下断语。

### 接口

`GET /api/qimen?date=2026-06-09&time=10:00&purpose=财运&ju=茅山&ji=阴阳&an=随门&birth=1990`，参数都可省略。没有出生年时可用 `seat` 给出所坐方位的宫数（正北 1、东北 8、正东 3、东南 4、正南 9、西南 2、正西 7、西北 6）。问事业时可用 `kind` 说明是升职还是求职；问财运时可用 `kind` 说明是投资、买东西、买房、卖东西、借钱、借出还是讨债；问失物时可用 `kind` 说明丢的是一般物品、钱、首饰、车还是书和证件；问学业时可用 `kind` 说明是升学还是驾照路考。

## 赞助

<a href="https://voilapro.app/?ref=github-qimen"><img src="voila-banner.png" alt="Voilà Pro" width="500"/></a>

本项目由 [Voilà Pro](https://voilapro.app/?ref=github-qimen) 赞助支持 —— macOS 语音输入工具。按住快捷键说话，文字直接落到光标处，中英法混说也能识别。

## 许可证

MIT License
