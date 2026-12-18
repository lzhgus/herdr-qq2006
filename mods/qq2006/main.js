// QQ 2006 skin for Herdr:
//   panel  left QQ main buddy panel (好友列表 / QQ群 / 音效通知)
//   tabs   top QQ merged chat window tab strip
//   chat   pane header ("与 xxx 聊天中" + QQ 黄色安全提示/Brief 条)
//   status bottom QQ 3D sunken status bar
//   dock   the right sidebar's page strip (QQ秀 / 群共享 / 传文件)
//   show   the QQ 秀 page of that sidebar
//   files  the 群共享 page: the focused chat's folder, with an editor
//   menu   classic QQ vertical-blue-banner popup menu (音效试听 / 新建 / 字号 / 换肤)
//   toast  classic QQ bottom-right system message popup (also default when Herdr invokes toast)

import { View, div } from "gpui-kit";
import { props, checking } from "herdr";
import { readSize, atStandardSize, carryOver } from "./kit.js";
import QQPanel from "./panel.js";
import QQTabs from "./tabs.js";
import QQChatHeader from "./chat.js";
import QQStatus from "./status.js";
import QQShow from "./show.js";
import QQDock from "./dock.js";
import QQFiles from "./files.js";
import QQMenu from "./menu.js";
import QQToast from "./toast.js";
import QQUpdate from "./update.js";

const ROLES = {
  panel: QQPanel,
  tabs: QQTabs,
  chat: QQChatHeader,
  status: QQStatus,
  show: QQShow,
  dock: QQDock,
  files: QQFiles,
  menu: QQMenu,
  toast: QQToast,
  update: QQUpdate,
};

export default class QQ2006 extends View {
  init(p, cx) {
    const pr = props() ?? p ?? {};
    const roleName = pr.role ?? (pr.title !== undefined || pr.body !== undefined ? "toast" : "panel");
    const R = ROLES[roleName];
    // Herdr gives a notification a window of one height, which a larger drawing overflows: it stays at 12px.
    this.fixed = roleName === "toast";
    if (!checking()) carryOver();
    readSize();
    this.role = R ? new R() : null;
    this.role?.init?.(pr, cx);
  }

  render(cx) {
    if (!this.role) return div().child(`qq2006: unknown role "${props()?.role}"`);
    readSize();
    return this.fixed ? atStandardSize(() => this.role.render(cx)) : this.role.render(cx);
  }
}
