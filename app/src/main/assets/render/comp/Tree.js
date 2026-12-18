import Base from "./Base.js";

export default class Tree extends Base {
  render() {
    const element = this.createElement("div");
    this.element = element;
    this.tree = document.createElement("ul");
    Object.assign(this.tree.style, { paddingLeft: "0", margin: "0" });
    element.appendChild(this.tree);
    this.refreshTree();
    return element;
  }

  refreshTree() {
    this.nodes = this._read(this.data.nodes, this.props.nodes) || [];
    this.tree.innerHTML = "";
    this.nodes.forEach((n) => this.tree.appendChild(this._renderNode(n)));
  }

  _renderNode(node) {
    const li = document.createElement("li");
    Object.assign(li.style, { listStyle: "none", margin: "4px 0" });

    const item = document.createElement("div");
    Object.assign(item.style, {
      display: "flex", alignItems: "center", padding: "4px 8px", cursor: "pointer",
    });

    const icon = document.createElement("span");
    Object.assign(icon.style, {
      marginRight: "8px", fontSize: "12px", transition: "transform 0.2s",
    });

    item.appendChild(icon);

    const hasChildren = node.children?.length > 0;
    if (hasChildren) {
      const childUl = this._renderChildren(node.children);
      const expanded = true;
      icon.textContent = "▶";
      icon.style.transform = expanded ? "rotate(90deg)" : "rotate(0deg)";
      li.appendChild(childUl);
      item.addEventListener("click", (e) => {
        if (e.target !== icon) return;
        const isOpen = childUl.style.display !== "none";
        childUl.style.display = isOpen ? "none" : "";
        icon.style.transform = isOpen ? "rotate(0deg)" : "rotate(90deg)";
      });
    } else {
      icon.innerHTML = "&nbsp;&nbsp;&nbsp;";
    }

    const label = document.createElement("span");
    label.textContent = node.label;
    item.appendChild(label);

    li.appendChild(item);
    return li;
  }

  _renderChildren(nodes) {
    const ul = document.createElement("ul");
    ul.style.paddingLeft = "20px";
    nodes.forEach((n) => ul.appendChild(this._renderNode(n)));
    return ul;
  }
}