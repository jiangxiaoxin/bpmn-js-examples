import "bpmn-js/dist/assets/diagram-js.css";
import "bpmn-js/dist/assets/bpmn-js.css";

import "bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css";

import "./style.css";

import BpmnModeler from "bpmn-js/lib/Modeler";

import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";

import diagram from "../resources/diagram.bpmn";

import { domify } from "min-dom";

import snippets from "./snippets";

import CommentDescriptor from "./myDescriptor.json"

hljs.registerLanguage("javascript", javascript);
hljs.initHighlightingOnLoad();

const container = document.querySelector(".modeler");

const modeler = new BpmnModeler({
  container, // ！！！ 如果只是处理逻辑，可以不需要container，这样不会渲染到页面上
  moddleExtensions: {
    comment: CommentDescriptor
  }
});

async function openDiagram(xml) {
  // debugger
  return modeler.importXML(xml).catch((err) => {
    console.log(err);
  });
}

/**
 * businessObject 应该是一个元素的属性集合
 * elementRegistry.get(id) 根据id获取元素，shape 和 connection 都能拿到
 * ElementFactory 用来创建元素
 * bpmnFactory.create('bpmn:Task', { id: 'Task_1', name: 'Task' }) 创建元素的属性对象
 * connect 用来连接两个节点，
 * modeling.createConnection(task, endEvent, { type: 'bpmn:SequenceFlow' }, process); 也可以连接，但不进行前置校验，比如两个节点是否可以连接
 */

const customFunc = () => {
  const elementFactory = modeler.get("elementFactory"),
    elementRegistry = modeler.get("elementRegistry"),
    modeling = modeler.get("modeling");

  const moddle = modeler.get("moddle");

  const eventBus = modeler.get("eventBus");

  eventBus.on("element.click", (e) => {
    // console.log('clickkkkkk', e.element);

    let businessObject = e.element.businessObject;
    let extensionElements = businessObject.extensionElements;
    if (!extensionElements) {
      extensionElements = moddle.create("bpmn:ExtensionElements", {
        values: [],
      });
      businessObject.extensionElements = extensionElements;

      // bpmn:Documentation 是系统默认的，所以可以直接创建。创建后可以写入对应的xml 节点下
      const docs = moddle.create("bpmn:Documentation", {
        text: "这是一个流程说明",
        textFormat: "text/plain", // 默认 text/plain
      });
      extensionElements.values.push(docs);
      // ！！！ 但这些不是bpmnjs 本身支持的，需要先通过 moddleExtensions 来进行扩展，才能moddle.create
      // extensionElements.values.push(
      //   moddle.create('flowable:Properties', {
      //   values: [
      //     moddle.create('flowable:Property', {
      //       name: '$OrangeDiagramType',
      //       value: 123456,
      //     }),
      //   ],
      // })
      // )

      // comment 通过 moddleExtensions 来进行扩展，才能moddle.create, 可以正常的保存
      const comment = moddle.create('comment:Comment', {
        author: 'Alice',
        content: '需要确认需求',
        timestamp: '2026-04-03T10:00:00'
      })

      businessObject.extensionElements.values.push(comment)

      modeling.updateProperties(e.element, businessObject);
    }
  });

  const bpmnFactory = modeler.get("bpmnFactory");

  const process = elementRegistry.get(processId);

  // 创建 StartEvent
  const startEvent = elementFactory.createShape({
    type: "bpmn:StartEvent",
  });

  startEvent.businessObject.name = "我是开始";

  // !!! 对于bpmn 默认支持的属性，上面 businessObject.name 就可以了，但是自定义的属性，需要通过 modeling 来设置
  modeling.updateProperties(startEvent, { time: new Date().toString() });

  // 通过 modeling 命令添加到图中
  modeling.createShape(
    startEvent,
    { x: 200, y: 100 }, // 位置
    process, // 父元素（根流程）
  );

  // 创建任务 1
  const task = elementFactory.createShape({
    type: "bpmn:UserTask",
    name: "起了个任务名称，能保存吗", // !!! 并没有在xml里出现，说明这样子并不生效
  });

  modeling.createShape(task, { x: 300, y: 200 }, process);
  modeling.connect(startEvent, task);

  // !! 通过这样可以创建任务，并且添加属性。不管是不是bpmn支持的属性，都可以保存下来
  const task2Obj = bpmnFactory.create("bpmn:ServiceTask", {
    name: "这样行不行",
    payload11: "这是自定义的，肯定不是bpmn:ServiceTask的属性",
  });
  const task2 = elementFactory.createShape({
    type: "bpmn:ServiceTask",
    businessObject: task2Obj,
  });

  modeling.createShape(task2, { x: 300, y: 400 }, process);
  modeling.connect(task, task2);
  modeling.connect(task2, task); // 会新增一条从2到1的连线，跟1到2区分开

  // console.log('222',task.id, task);
  // console.log('111', elementRegistry.get(task.id) === task) // true 是一样的
  /**
   * task 比较重要的属性, task 就是个 ShapeImpl
   * ------- id
   * ------ businessObject
   * ------ incoming
   * ------ outgoing ----ConnectionImpl
   * ------------------ id
   * ------------------ source-------ShapeImpl
   * ------------------ target
   * ------ type
   * ------ name
   }
   */

  const task3 = elementFactory.createShape({
    type: "bpmn:UserTask",
  });

  task3.businessObject.name = "我是任务3";
  modeling.createShape(task3, { x: 500, y: 200 }, process);

  modeling.connect(task2, task3);
  modeling.connect(task3, task);
  modeling.connect(task3, task2);
  //  console.log('task3', task3);
  const edgeToTask = task3.outgoing.find((edgeItem) => edgeItem.target == task);
  console.log("🚀 ~ app.js:109 ~ customFunc ~ edgeToTask:", edgeToTask);

  if (edgeToTask) {
    modeling.updateProperties(edgeToTask, {
      // 对于连线，也可以通过 modeling 来设置属性
      name: "我是任务3到任务1的连线",
      hi: "hello from edge",
    });

    const newCondition = moddle.create("bpmn:FormalExpression", {
      body: "${ value > 100 }",
    });

    modeling.updateProperties(edgeToTask, {
      conditionExpression: newCondition, // 而这种内置的，xml里是挂在边的内部属性节点上
      customCondition: newCondition, //!!! 这种自定义的属性，是挂在边上的
    });
  }

  // setTimeout(() => {
  //   modeling.updateProperties(task2, {payload11: "我又改了"}) // !!! 这样可以动态的修改属性，最后也会存到xml里
  //   modeler.saveXML({ format: true }).then(({ xml }) => console.info(xml));
  // }, 2000);

  // modeler.saveXML({ format: true }).then(({ xml }) => console.info(xml));
};

/**
 * Load snippet, display code and show resulting diagram.
 *
 * @param {Function} fn
 * @param {String} diagram
 */
function loadSnippet(fn, diagram, id) {
  openDiagram(diagram).then(() => {
    if (id == "introduction") {
      customFunc();
    } else {
      // (1) Reset zoom
      modeler.get("canvas").zoom("fit-viewport");

      // (2) Execute snippet
      fn(modeler);

      // (3) Display snippet code
      let code = formatSnippetCode(fn.toString());

      document.querySelector(".snippet__code").textContent = code;

      hljs.highlightBlock(document.querySelector(".snippet__code"));
    }

    // (4) Export to console
    modeler.saveXML({ format: true }).then(({ xml }) => console.info(xml));
  });
}

const now = Date.now();
const processId = `Process_${now}`;
const diagramId = `BPMNDiagram_${now}`;
const planeId = `BPMNPlane_${now}`;

/**
 * Set up snippets.
 *
 * @param {Array<Object>} snippets
 */
function setUpSnippets(snippets) {
  const snippetsList = document.getElementsByClassName("snippets__list")[0];

  function handleSnippetClick(snippetsListItem, snippet) {
    snippetsListItems.forEach(({ classList }) =>
      classList.remove("snippets__list-item--active"),
    );

    snippetsListItem.classList.add("snippets__list-item--active");
    // debugger

    if (snippet.id == "introduction") {
      // 构建一个基本的bpmn结构
      // TODO 如何使用代码完全从零,构建下面这个结构我还没找到办法
      const templateBpmn = `
  <?xml version="1.0" encoding="UTF-8"?>
<bpmn2:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn2="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="Definitions_1" targetNamespace="http://bpmn.io/schema/bpmn" exporter="Camunda Modeler" exporterVersion="4.1.0" xsi:schemaLocation="http://www.omg.org/spec/BPMN/20100524/MODEL BPMN20.xsd">
  <bpmn2:process id="${processId}" name="未定义的流程" isExecutable="false">
    
  </bpmn2:process>
  <bpmndi:BPMNDiagram id="${diagramId}">
    <bpmndi:BPMNPlane id="${planeId}" bpmnElement="${processId}">
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn2:definitions>

`;

      loadSnippet(snippet.fn, templateBpmn, snippet.id);
    } else {
      loadSnippet(snippet.fn, snippet.diagram || diagram, snippet.id);
    }
  }

  const snippetsListItems = snippets.map((snippet) => {
    const snippetsListItem = domify(
      `<li id="${snippet.id}" class="snippets__list-item"><h3 class="snippets__list-item-name">${snippet.name}</h3><p class="snippets__list-item-description">${snippet.description}</p></li>`,
    );

    snippetsListItem.addEventListener("click", () => {
      handleSnippetClick(snippetsListItem, snippet);
    });

    snippetsList.appendChild(snippetsListItem);

    return snippetsListItem;
  });

  handleSnippetClick(snippetsListItems[0], snippets[0]);
}

/**
 * Format snippet code by removing first and last line and
 * removing unnecessary indentation.
 *
 * @param {string} snippetCode
 *
 * @return {string}
 */
function formatSnippetCode(snippetCode) {
  let lines = snippetCode.split("\n");

  // (1) Remove surrounding function block
  lines = lines.slice(1, lines.length - 1);

  // (2) Remove unnecessary indentation
  const indentation = lines.reduce((indentation, line) => {
    line = line.search(/\S/);

    return line != -1 && line < indentation ? line : indentation;
  }, Infinity);

  return lines.map((line) => line.substring(indentation)).join("\n");
}

// 添加输出 XML 到控制台的功能
document.getElementById("js-print-xml").addEventListener("click", async () => {
  try {
    const { xml } = await modeler.saveXML({ format: true });
    console.log("BPMN XML:", xml);
    // alert('XML 已输出到控制台，请打开开发者工具(F12)查看');
  } catch (err) {
    console.error("导出 XML 失败:", err);
    alert("导出 XML 失败: " + err.message);
  }
});

setUpSnippets(snippets);
