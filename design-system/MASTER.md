# 教学工作台 v0.18

沿用原站蓝色、白底、系统中文字体及绿色已签名、琥珀色待签名。原站基础变量与原生表单样式仍由 index.html 提供。tokens.css 收录列表、反馈单共用的颜色、间距、字号、控件高度与圆角。components.css 管理新增布局。反馈单以 1080 像素宽导出，使用原站字体与颜色，独立于 A4 签单。

使用 preview.html 查看离线生产组件。更新页面结构后从仓库根运行 python3 design-system/preview.py 刷新预览。预览文件仅用于开发验收。

## 界面决策与依据

- [Linear 视图设置](https://linear.app/docs/display-options) 提供同一批数据的多种浏览方式。首页用同一组签单切换卡片和列表，只记布局偏好，不在重开页面时恢复旧学生的勾选。
- [Asana 任务详情](https://help.asana.com/s/article/task-fields) 支持点选项目查看详情。学生卡片打开右侧详情，保留原有搜索与位置。手机铺满可用宽度。
- [Google Classroom 学生作业](https://support.google.com/edu/classroom/answer/9157286) 按学生归集和筛选作业。这里由教师标记状态，没有学生在线提交时不推断是否完成。

保持蓝色与白底。桌面页头和正文共享 1232px 内容宽度，紧凑屏幕跟随工作区左右边距。每次调整检查品牌与正文、右侧导航与最后一列的实际边缘。键盘可用姓名按钮打开个人主页，Escape 关闭。用独立浏览器查看窄屏、横屏和桌面，验证筛选、返回、归档和存储失败路径中受影响的部分。

## v0.18 阅读层级

参考 [Linear 导航与面板改版](https://linear.app/now/how-we-redesigned-the-linear-ui) 的对齐和密度处理、[Atlassian 排版指南](https://atlassian.design/foundations/typography-beta/applying-typography/) 的文本层级。统一系统字体，标题 22px，卡片姓名 18px，正文 15px，控件 14px，说明 13px。长文采用 1.75 倍行高，日期用等宽数字。桌面左右内边距 24px，手机 16px。反馈图片按 1080px 宽独立排版，标题 58px、正文 40px，基础信息分两列，正文单列。A4 签单沿用原版式。

## v0.18 首屏优先级

参考 [Things 的列表组织](https://culturedcode.com/things/support/articles/2803579/) 与 [Linear 的界面简化](https://linear.app/now/how-we-redesigned-the-linear-ui)。首屏优先展示当前可做的事。依赖勾选的操作在选中后出现，低频控件按需打开。需要老师额外维护的字段，应先说明能节省哪项重复工作。以下版本以本节及互动规范最后一条为准。
