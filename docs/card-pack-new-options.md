# 卡包新增可选道源、法门、大道

`schemaVersion: 1` 的卡包可在顶层使用 `sources`、`methods`、`daos` 数组。导入后，这些条目会与内置选项一起出现在第一页、引导车卡和随机生成的候选池中。卡包管理会把每个条目计为一项内容。原有 `resources` 数组仍用于扩展已有或本卡包新增选项的子资源。

## 基本格式

```json
{
  "schemaVersion": 1,
  "id": "community.my-options",
  "name": "自定义选项",
  "version": "1.0.0",
  "sources": [],
  "methods": [
    {
      "name": "示例法门",
      "desc": "法门描述。",
      "attackBuffs": ["入门攻击增益。", "筑基攻击增益。"],
      "insights": [
        { "name": "练气·初悟", "text": "初始感悟内容。" },
        { "name": "筑基·进阶", "text": "筑基感悟内容。" }
      ],
      "originInsights": [
        { "name": "练气本源·初悟", "text": "本源感悟内容。" }
      ],
      "techniques": {
        "qi": { "name": "入门技艺", "text": "技艺内容。" },
        "foundation": { "name": "进阶技艺", "text": "进阶技艺内容。" }
      }
    }
  ],
  "daos": [
    {
      "name": "示例大道",
      "desc": "大道描述。",
      "effectName": "大道效果名",
      "effect": "大道效果内容。",
      "qiMethods": [{ "name": "练气功法", "text": "功法内容。" }],
      "foundationMethods": [{ "name": "筑基功法", "text": "功法内容。" }]
    }
  ],
  "resources": []
}
```

`methods` 至少需要 `name`、`desc`、一条 `attackBuffs` 和一张名称以 `练气·` 开头的 `insights` 卡。第二条攻击增益、筑基感悟、`originInsights`、`techniques` 和 `questions` 可按已写成的境界提供；未提供的阶段不会自动生成卡片。`daos` 至少需要 `name`、`desc` 和 `effect`；`effectName`、`keywords`、`resourceTendency`、`qiMethods`、`foundationMethods` 和 `questions` 可选。功法卡与感悟卡使用 `name`、`text` 字段。

新选项的名称不能与内置选项或其他已安装卡包的同类名称重复。同一 `id` 的新版卡包会在导入时提示替换。卡包保存在当前浏览器的本地存储中，每位玩家需要自行导入。

新增道源的完整例子见 [`public/风道源卡包.json`](../public/风道源卡包.json)。

### 发送到壶中天

角色投递以当前车卡器展示为准：官方、卡包和手填资源统一按显示内容发送。房间只展示当前卡面位置上的卡，保留顺序，不从规则表补卡；移入卡库的卡不出现在房间面板。道源、法门、大道效果及资源栏虚实格以投递时的快照为准。投递快照不改变本地存档和 JSON 导出格式。
