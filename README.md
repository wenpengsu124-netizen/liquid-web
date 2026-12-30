# ICU 成人患者 48 小时预后风险评估工具（临床试用版 `v2.0.0`）

**永久公网在线试用链接（GitHub Pages，纯浏览器本地计算、无需安装）：**
`https://wenpengsu124-netizen.github.io/liquid-web/`

本仓库提供面向临床试用的极简版 **48 小时 ICU 院内死亡风险评估网页工具**（中/英双语，默认中文，零外部 CDN，**所有 5 个冻结模型均在访问者浏览器本地运行，不向任何服务器上传输入数据**）。

> **合规声明**：本工具仅限院内科研试用参考，**不是获批临床医疗器械**，不作为独立临床诊疗依据。适用对象为入 ICU 满 48 小时仍存活且在科的成人患者（≥ 18 岁），不支持入科 48 小时前的实时预警。公开试用时，**请勿录入或上传含患者姓名、病案号、身份证号等身份信息的 CSV 文件**。

## 核心功能（`v2.0.0`）

1. **如何使用**（顶部可折叠 3 步说明）：明确适用对象、录入规范与结果解读方式。
2. **数据录入**：4 项静态基线（缺失可留空）+ 32 项 ICU 常用动态监测与检验指标（支持 `手动录入` 与 `CSV 导入`，兼容 `time_hours,parameter,value` 和 PhysioNet `Time,Parameter,Value` `HH:MM` 格式）。
3. **预测结果与自动推荐**：
   - 保持全部 5 个锁定模型的固定顺序（`CfC`、`LightGBM`、`LSTM`、`GRU-D`、`LR`），展示预测院内死亡概率进度条与风险分层（`<8%` 低、`8–25%` 中、`≥25%` 高）。
   - 根据当前输入的监测特征自动识别场景（多时段监测、缺呼吸频率、末段 36–48 h 无记录、高度稀疏、仅基线），并在最适合的模型行高亮 **「优先参考」** 徽章及 1 句说明。
   - 右侧附默认折叠的 **「各模型适用场景说明」**，以及仅在异常或缺失提示触发时出现的 **「数据异常与提示」**。

## 本地运行

```bash
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000
```

打开浏览器访问 `http://127.0.0.1:8000`。

## Docker 部署（永久公网 HTTPS）

本仓库根目录已内置兼容 **Hugging Face Spaces (Docker)**、**魔搭社区创空间**、**Render / Railway / Fly.io** 及任意云服务器的 `Dockerfile`（默认监听 `${PORT:-7860}`，使用非 root 用户并安装精简 CPU 版 PyTorch）。

```bash
docker build -t icu-48h-pilot .
docker run --rm -p 7860:7860 icu-48h-pilot
```

### 一键免费上线至 Hugging Face Spaces

1. 登录 [Hugging Face Spaces](https://huggingface.co/new-space)，创建新 Space，选择 **Docker** SDK（Blank），Visibility 选 **Public**（公开链接任何人可访问）。
2. 将本仓库代码（或 `Dockerfile`、`app.py`、`model_runtime.py`、`frozen_artifacts/`、`static/`）上传或同步到该 Space 仓库。
3. 等待自动构建完成后，即可获得永久可用的公网 `https://<用户名>-<space名>.hf.space` 链接。

## 资产与数据说明

- 本仓库**不包含任何真实患者数据**（零 `subject_id`、`hadm_id`、`stay_id` 或逐患者表格）。
- `frozen_artifacts/` 包含 9 项经 SHA-256 指纹锁定的推理模型、清洗规则与校准器资产。
