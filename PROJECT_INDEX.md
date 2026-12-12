# Nature 项目索引

> 最后更新：2026-12-12
> 本文档为 AI 编码快速建立上下文而维护，包含完整的架构、模块、数据流和约定说明。

---

## 一、项目概览

| 属性 | 值 |
|------|-----|
| 包名 | `org.nature` |
| 类型 | Android 原生应用（单 Activity + 后台 Service） |
| 架构 | Java 主壳 + Python 动态脚本（Chaquopy） |
| 前端 | WebView + 自研 DSL 渲染引擎（纯 JS，无框架依赖） |
| minSdk / targetSdk | 35 / 35 |
| Java 版本 | 17 |
| Python 版本 | 3.14 |
| NDK ABI | arm64-v8a |
| 屏幕方向 | landscape（横屏全屏） |

### 核心依赖

| 依赖 | 版本 | 用途 |
|------|------|------|
| Chaquopy Gradle | 17.0.0 | Java ↔ Python 互操作 |
| Fastjson2 | 2.0.9.android | JSON 序列化（Java ↔ Python 数据转换） |

---

## 二、目录结构

```
nature/
├── app/
│   ├── build.gradle                  # 模块级构建配置
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/org/nature/
│       │   ├── activity/             # Activity 层
│       │   │   └── MainActivity.java      ← 唯一入口 Activity
│       │   ├── service/              # Service 层
│       │   │   └── JobService.java        ← 前台定时任务服务
│       │   ├── db/                   # 数据库层
│       │   │   └── DB.java                 ← SQLite 连接池封装
│       │   ├── config/               # 常量配置
│       │   │   └── Config.java             ← 接口常量（DB路径、SQL模板、通道ID）
│       │   ├── html/                 # WebView Bridge
│       │   │   └── NativeManager.java      ← @JavascriptInterface 桥接类
│       │   └── util/                 # 工具类包
│       │       ├── CtxUtil.java            ← 全局 Context + WebView 管理器
│       │       ├── DbUtil.java             ← DB.java 的便捷封装
│       │       ├── ExecUtil.java           ← 线程池 + 重试执行
│       │       ├── FileUtil.java           ← 文件创建工具
│       │       ├── HttpUtil.java           ← GET/POST 原生实现
│       │       ├── JobUtil.java            ← 定时任务脚本加载器
│       │       ├── Md5Util.java            ← MD5 工具
│       │       ├── NotifyUtil.java         ← 通知 + TTS 语音播报
│       │       └── PythonUtil.java         ← Python 运行时管理器 + 互操作
│       ├── python/
│       │   ├── nature_main.py              ← Python 核心模块（动态执行、任务加载）
│       │   ├── sql_builder.py              ← SQL 模板构建器（{param} 占位符）
│       │   └── module_script.py            ← 模块脚本管理（CRUD + 动态加载）
│       ├── assets/
│       │   ├── index.html                  ← WebView 入口页面（主题/字体/页面栈）
│       │   ├── render/                     ← DSL 渲染引擎
│       │   │   ├── DslParser.js            ← DSL JSON → DOM 解析器
│       │   │   ├── comp/                   ← 组件实现（25+ 组件：Button/Table/Chart...）
│       │   │   └── css/render.css
│       │   ├── util/                       ← 前端工具（Invoker/Message/Reactive...）
│       │   └── chart/                      ← 图表组件（K线/折线）
│       └── res/                            ← Android 资源
├── build.gradle                      # 项目级构建配置
└── settings.gradle
```

---

## 三、启动流程

```
App 启动
  │
  └── MainActivity.onCreate()
       ├── verifyStoragePermissions()          ← 请求 MANAGE_EXTERNAL_STORAGE
       ├── CtxUtil.init(this)                  ← 全局 Context + 构建 WebView
       ├── PythonUtil.init()                   ← 启动 Chaquopy Python 运行时
       │    ├── Python.start(AndroidPlatform)
       │    ├── 加载 nature_main / module_script 模块
       │    └── 缓存 builtins / do_exec / to_json PyObject
       ├── NotifyUtil.init()                   ← 创建 NotificationChannel + TTS 单例
       ├── setContentView(CtxUtil.getView())  ← 显示 WebView
       └── CtxUtil.show()                      ← 加载 file:///android_asset/index.html
            │
            └── 前端 startApp()
                 └── openPage("main", null)   ← 从 DB 读取 main 页面 DSL 配置并渲染
```

---

## 四、核心模块详解

### 4.1 数据库层 — DB.java

- **类型**：手写连接池（ConcurrentHashMap 按 path 缓存 DB 实例）
- **连接模型**：1 写实例 + N 读实例（N = CPU 核心数）
- **读策略**：`LinkedList` 实现生产者-消费者模式，`synchronized wait/notify` 控制并发
- **SQLite 路径**：`Environment.getExternalStorageDirectory()` + 相对路径
- **DB 文件**：
  - `nature/common.db` — 任务配置、模块脚本
  - `nature/html.db` — 页面 DSL 配置

```java
// 使用方式
DB db = DB.create("nature/common.db");
List<Map<String, Object>> rows = db.list("select * from xxx", null, cursorMapper);
```

### 4.2 Python 互操作 — PythonUtil.java + nature_main.py

```
Java 世界                          Python 世界
─────────                          ───────────
PythonUtil.exec(jsonParam)         nature_main.do_exec(param)
  │  JSON 字符串                       │  json.loads
  │                                    ├── module + func → module_func_exec()
  │                                    └── script         → dynamic_exec()
  │                                    返回 to_json({code, data/error})
  ←───────────────────────────────────────── JSON 字符串
```

**数据转换机制**（关键设计）：
- Java → Python：`PythonUtil.toPython(Object)` → JSON 序列化 → `json.loads` → PyObject
- Python → Java：`PythonUtil.toJava(PyObject)` → `to_json` → JSON 反序列化 → Object

这意味着**所有跨边界的数据都是 JSON 可序列化的**，Python 侧的 dict/list/str/int/float 天然映射到 Java 的 Map/List/String/Number。

### 4.3 定时任务 — JobService.java + JobUtil.java

```
JobService (前台 Service, 1s tick)
  │
  └── task()
       ├── 发送心跳通知 NotifyUtil.notify()
       └── exec(currTime)
            ├── JobUtil.jobs() → Map<String, PyObject>  ← 预加载的任务函数
            └── 遍历执行（lockMap 防重复, ExecUtil.submit 异步提交）
```

**任务加载流程**：
```
JobUtil.init()
  ├── SQL: select name,script from job_config where status='1'
  └── 对每行: nature_main.get_job_func(script) → exec(script) → 提取 do_exec 函数
  └── 缓存到 JOB_MAP
```

### 4.4 WebView Bridge — NativeManager.java

```javascript
// 前端调用
native.page(id, pageId)          → 读取 page_config 表获取 DSL
native.asyncInvoke(id, param)    → 执行 Python 脚本
native.closePage()               → 页面栈弹出 / moveTaskToBack

// Java 回调前端
CtxUtil.callback(id, result)     → webview.evaluateJavascript("asyncCallback(id, result)")
```

### 4.5 DSL 渲染引擎

前端从 DB 读取 DSL JSON 配置后，通过自研渲染引擎构建 UI：

```
DSL JSON
  │
  └── DslParser.parse()          ← 解析 AST
       └── render()              ← 实例化组件 → 挂载 DOM
            └── window.mountedCompMap  ← 全局组件实例表
```

支持组件：Button/Table/Chart/Input/Select/Tree/Modal/Tab/DatePicker/TimePicker/Checkbox/Radio/TextArea/KlineChart/LineChart 等 25+ 种。

---

## 五、SQL 模板机制

**Python 侧 `sql_builder.py`** 提供了两种模板函数：

| 函数 | 语法 | 场景 |
|------|------|------|
| `sql_one(template, obj)` | `{field}` 占位符 | 单条 INSERT/UPDATE/DELETE |
| `sql_each(template, items)` | `[...]` 循环块 | 批量 INSERT VALUES |

```python
# 示例
sql = "update page_config set config={config} where id={id}"
sql_one(sql, {"config": "...", "id": "1"})
# → update page_config set config='...' where id=1

sql = "insert into t(a,b) values[({a},{b})]"
sql_each(sql, [{"a":1,"b":2}, {"a":3,"b":4}])
# → insert into t(a,b) values(1,2),(3,4)
```

**格式化规则**（`do_format`）：
- None → NULL
- str → 单引号包裹 + 转义单引号
- bool → TRUE/FALSE
- int/float/Decimal → 直接 str()
- datetime → `'YYYY-MM-DD HH:MM:SS'`

---

## 六、线程模型

```
主线程                          ExecUtil 线程池                    JobService 定时线程
(UI/WebView)                    (core=32, max=64)                  (ScheduledThreadPool)
  │                               │                                  │
  ├── WebView JS 回调             ├── PythonUtil.exec()               ├── task() 心跳通知
  ├── NotifyUtil.init()           ├── JobUtil.jobs() 任务执行         └── exec() → lockMap
  └── CtxUtil.callback()          ├── DbUtil.list/find/update
  │                               └── HTTP 请求
  │
  └── JobService.onCreate()       所有耗时操作都在这里
       └── Python 初始化
```

**关键线程安全点**：
| 组件 | 机制 |
|------|------|
| DB.java 读连接池 | `synchronized` + `wait/notify` |
| JobService.service | `volatile` + 双重检查锁 |
| JobUtil.JOB_MAP | `HashMap`（init 时单线程写入，之后只读） |
| JobService.lockMap | `ConcurrentHashMap`（防任务重复执行） |
| NotifyUtil.tts | `volatile`（跨线程可见性） |
| ExecUtil 线程池 | 固定 32 核心 / 64 最大 / 1s 空闲回收 |

---

## 七、工具类速查

### CtxUtil.java（核心上下文）
| 方法 | 说明 |
|------|------|
| `init(Context)` | 初始化全局 Context + 构建 WebView |
| `get()` | 获取 Context |
| `getView()` | 获取 WebView 实例 |
| `show()` | 加载首页 |
| `refresh()` | 重新加载当前页面 |
| `callback(id, res)` | 回调前端 JS |
| `startService/stopService()` | 启停 Service |
| `isServiceRunning()` | 检查 Service 状态 |

### DbUtil.java（DB 便捷层）
| 方法 | 说明 |
|------|------|
| `list(path, sql)` → `List<Map>` | 查询列表 |
| `find(path, sql)` → `Map` | 查询单条 |
| `update(path, sql)` → `int` | 执行 INSERT/UPDATE/DELETE |
| `ddl(path, sql)` → `int` | 执行 DDL/DML |
| `refresh()` | 关闭所有 DB 连接 |

### PythonUtil.java（Python 桥接）
| 方法 | 说明 |
|------|------|
| `init()` | 启动 Python 运行时（幂等） |
| `exec(param)` → String | 执行 Python 代码（JSON 输入输出） |
| `list/find/update/ddl()` | Python 侧调用 Java DB |
| `toPython / toJava` | PyObject ↔ Java Object 转换 |
| `refresh()` | DbUtil.refresh + CtxUtil.refresh |

### NotifyUtil.java（通知 + 语音）
| 方法 | 说明 |
|------|------|
| `init()` | 创建 NotificationChannel + TTS 单例 |
| `notify(title, content)` | 发送覆盖式通知（固定 ID） |
| `notifyOne(title, content)` | 发送堆叠式通知（递增 ID） |
| `speak(text)` | 语音播报（QUEUE_ADD 排队模式） |

### ExecUtil.java（线程池 + 重试）
| 方法 | 说明 |
|------|------|
| `single(Supplier, Function)` | 单任务同步执行（含重试 3 次） |
| `batch(Supplier<List>, Function)` | 批量并发执行 |
| `submit(Runnable/Callable)` | 异步提交任务 |

---

## 八、Java ↔ Python 跨语言调用示例

### Java 调 Python

```java
// 方式 1: 直接执行动态脚本
String jsonResult = PythonUtil.exec("{\"script\": \"def do_exec(x): return x*2\", \"args\": {\"x\": 21}}");

// 方式 2: 调用已加载模块的函数
String jsonResult = PythonUtil.exec("{\"module\": \"module_script\", \"func\": \"do_list\", \"args\": {}}");
```

### Python 调 Java（module_script.py 示例）

```python
from org.nature.util import PythonUtil
from sql_builder import sql_one, sql_each

# Python 侧直接调 Java 静态方法
rows = PythonUtil.list("nature/common.db", "select * from xxx")
count = PythonUtil.update("nature/common.db", sql_one(sql, datum))
PythonUtil.ddl("nature/common.db", "create table if not exists ...")
```

### Python 加载动态模块

```python
# module_script.do_load() 实现
spec = importlib.util.spec_from_loader(module, loader=None)
module_obj = importlib.util.module_from_spec(spec)
sys.modules[module] = module_obj
exec(script, module_obj.__dict__)
```

这使得前端可以通过 CRUD module_script 表来热加载 Python 模块，无需重启 App。

---

## 九、前端 DSL 协议（来自 page_config 表）

```json
{
  "title": "页面标题",
  "styles": { "width": "100vw", "height": "100vh" },
  "children": [
    {
      "type": "Container",
      "styles": { "flexDirection": "row" },
      "children": [
        {
          "type": "Button",
          "text": "点击",
          "onClick": "openPage('detail', null)"
        }
      ]
    }
  ]
}
```

---

## 十、约定 & 规范

### 异常处理约定
- **工具类/框架代码**：catch 后 `throw new RuntimeException(e)`，不吞异常
- **定时任务代码**（JobService）：catch 后 `NotifyUtil.notifyOne(...)`，通知用户异常发生
- **Python 侧**：raise ValueError/Warning，Java 侧通过 JSON code 字段感知（success/warning/error）

### 空检查约定
- **DB.list/find**：find 返回 null 表示无结果
- **NotifyUtil.speak()**：tts == null 时静默跳过（不 throw）
- **JobService.lockMap**：用 `putIfAbsent` 做任务并发锁

### 资源管理约定
- DB 连接：DB.refresh() 在 PythonUtil.refresh() 中统一释放
- WebView：单例持有，不销毁
- TTS 引擎：单例复用，App 进程死时系统自动回收

### 存储权限
- 需要 `MANAGE_EXTERNAL_STORAGE`（Android 11+ 全盘访问）
- 数据库文件直接写 `Environment.getExternalStorageDirectory()`
- 无 Room，无 ContentProvider，完全手写 SQLite

### 线程池参数
```java
SIZE_CORE = 32, SIZE_MAX = 64, ALIVE_TIME = 1s
// ScheduledThreadPoolExecutor 核心数 = CPU 核心数
```

---

## 十一、关键数据流图

```
┌────────────────────────────────────────────────────────────────────┐
│                          App 整体架构                              │
│                                                                    │
│  ┌──────────────┐   ┌───────────────┐   ┌──────────────────────┐  │
│  │  MainActivity │──▶│    WebView    │──▶│ NativeManager (@JS)  │  │
│  │  (唯一入口)    │   │  (DSL 渲染)   │   │   (Bridge 桥接)      │  │
│  └──────────────┘   └──────┬────────┘   └───────┬──────────────┘  │
│                            │                    │                  │
│                     openPage("main")      asyncInvoke(page)        │
│                            │                    │                  │
│                            ▼                    ▼                  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    CtxUtil (全局门面)                         │  │
│  └──────────┬──────────────┬───────────────┬───────────────────┘  │
│             │              │               │                      │
│             ▼              ▼               ▼                      │
│  ┌──────────────┐  ┌────────────┐  ┌──────────────────────────┐    │
│  │ PythonUtil   │  │  DbUtil    │  │    ExecUtil (线程池)     │    │
│  └──────┬───────┘  └─────┬──────┘  └────────┬─────────────────┘    │
│         │                │                  │                       │
│         ▼                ▼                  ▼                       │
│  ┌──────────────┐  ┌────────────┐  ┌──────────────────────────┐    │
│  │ nature_main  │  │    DB      │  │   HTTP / 任务函数执行    │    │
│  │  (Python)    │  │  (连接池)  │  │                          │    │
│  └──────┬───────┘  └─────┬──────┘  └──────────────────────────┘    │
│         │                │                                         │
│         ▼                ▼                                         │
│  ┌──────────────┐  ┌────────────┐                                  │
│  │ Chaquopy     │  │  SQLite    │                                  │
│  │ Python 3.14  │  │ 文件存储   │                                  │
│  └──────────────┘  └────────────┘                                  │
│                                                                    │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │ JobService (前台 Service, 1s tick)                       │     │
│  │  ├── ScheduledThreadPoolExecutor (CPU核心数线程)          │     │
│  │  ├── 加载 job_config → Python 函数缓存                   │     │
│  │  ├── 每秒执行所有启用的任务脚本                           │     │
│  │  └── WakeLock 保活                                        │     │
│  └───────────────────────────────────────────────────────────┘     │
└────────────────────────────────────────────────────────────────────┘
```