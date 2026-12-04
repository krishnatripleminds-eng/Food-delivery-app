"use client";

import type { ReactNode } from "react";
import { OperationsShell } from "@/features/operations/operations-foundation";
import styles from "./worker-portal.module.css";

export type WorkerSection = "dashboard" | "orders" | "order-detail" | "tasks" | "profile";
type TaskState = "NEW" | "PREPARING" | "READY_FOR_PICKUP" | "COMPLETED" | "CANCELLED";

const tasks: Array<{
  id: string;
  title: string;
  order: string;
  items: string;
  state: TaskState;
  age: string;
  next: string;
  urgent?: boolean;
}> = [
  {
    id: "task-10484",
    title: "Prepare order",
    order: "#10484",
    items: "2× Butter chicken biryani · 1× garlic bread",
    state: "PREPARING",
    age: "12 min ago",
    next: "Finish preparation",
    urgent: true,
  },
  {
    id: "task-10491",
    title: "New order",
    order: "#10491",
    items: "1× mushroom pizza · extra olives",
    state: "NEW",
    age: "2 min ago",
    next: "Start preparation",
  },
  {
    id: "task-10479",
    title: "Ready for pickup",
    order: "#10479",
    items: "4 items · packed",
    state: "READY_FOR_PICKUP",
    age: "8 min ago",
    next: "Hand over to partner",
  },
  {
    id: "task-10465",
    title: "Completed order",
    order: "#10465",
    items: "1× citrus grain bowl",
    state: "COMPLETED",
    age: "Yesterday",
    next: "No action",
  },
];

function TaskList({ compact = false }: { compact?: boolean }) {
  const list = compact ? tasks.slice(0, 3) : tasks;
  return (
    <ul className={styles.taskList}>
      {list.map((task) => (
        <article className={`${styles.taskCard} ${task.urgent ? styles.urgent : ""}`} key={task.id}>
          <div className={styles.taskMarker} aria-hidden="true" />
          <div className={styles.taskBody}>
            <div className={styles.taskTop}>
              <span className={styles.taskType}>{task.title}</span>
              <span className={`${styles.status} ${styles[`status--${task.state.toLowerCase()}`]}`}>
                {task.state.replaceAll("_", " ")}
              </span>
            </div>
            <h3>{task.order}</h3>
            <p>{task.items}</p>
            <small>
              {task.age} · Next: {task.next}
            </small>
          </div>
          <button className={styles.taskAction} type="button">
            View
          </button>
        </article>
      ))}
    </ul>
  );
}

function WorkerPanel({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <span className={styles.readOnly}>MOCK / READ ONLY</span>
      </div>
      {children}
    </section>
  );
}

export function WorkerPortalPage({ section }: { section: WorkerSection }) {
  if (section === "orders")
    return (
      <OperationsShell
        portal="worker"
        eyebrow="WORKER / ORDERS"
        title="Orders that need your hands."
        description="A preparation-focused queue for the Spice Garden merchant team."
      >
        <WorkerPanel eyebrow="ORDER QUEUE" title="Active preparation work">
          <TaskList />
        </WorkerPanel>
      </OperationsShell>
    );
  if (section === "order-detail")
    return (
      <OperationsShell
        portal="worker"
        eyebrow="WORKER / ORDER DETAIL"
        title="Order #10484"
        description="Preparation context for the merchant-scoped staff workflow."
      >
        <div className={styles.detailGrid}>
          <WorkerPanel eyebrow="CURRENT STATE" title="Preparing">
            <div className={styles.detailList}>
              <p>
                <span>Received</span>
                <strong>12:42 · 12 min ago</strong>
              </p>
              <p>
                <span>Items</span>
                <strong>3 items</strong>
              </p>
              <p>
                <span>Customization</span>
                <strong>Extra raita</strong>
              </p>
              <p>
                <span>Next action</span>
                <strong className={styles.actionText}>Finish preparation</strong>
              </p>
            </div>
          </WorkerPanel>
          <WorkerPanel eyebrow="TASK CONTEXT" title="Assigned to you">
            <div className={styles.detailList}>
              <p>
                <span>Working for</span>
                <strong>Spice Garden · Restaurant</strong>
              </p>
              <p>
                <span>Task</span>
                <strong>Kitchen preparation</strong>
              </p>
              <p>
                <span>Customer details</span>
                <strong>Limited to fulfillment need</strong>
              </p>
            </div>
            <p className={styles.note}>
              Order state changes are intentionally read-only until backend authorization exists.
            </p>
          </WorkerPanel>
        </div>
      </OperationsShell>
    );
  if (section === "tasks")
    return (
      <OperationsShell
        portal="worker"
        eyebrow="WORKER / TASKS"
        title="The next action is always clear."
        description="Group work by urgency and preparation state, without turning the workspace into a dashboard."
      >
        <WorkerPanel eyebrow="TASK BOARD" title="Your task list">
          <div className={styles.taskGroups}>
            <div>
              <h3>
                Needs attention <span>2</span>
              </h3>
              <TaskList compact />
            </div>
            <div>
              <h3>
                Completed today <span>1</span>
              </h3>
              <TaskList compact />
            </div>
          </div>
        </WorkerPanel>
      </OperationsShell>
    );
  if (section === "profile")
    return (
      <OperationsShell
        portal="worker"
        eyebrow="WORKER / PROFILE"
        title="Your work context."
        description="A personal profile for a merchant-scoped worker, without ownership controls."
      >
        <div className={styles.detailGrid}>
          <WorkerPanel eyebrow="MERCHANT CONTEXT" title="Working for Spice Garden">
            <div className={styles.detailList}>
              <p>
                <span>Business type</span>
                <strong>Restaurant</strong>
              </p>
              <p>
                <span>Assigned role</span>
                <strong>Kitchen lead</strong>
              </p>
              <p>
                <span>Scope</span>
                <strong>Merchant staff</strong>
              </p>
              <p>
                <span>Account status</span>
                <strong className={styles.actionText}>ACTIVE</strong>
              </p>
            </div>
          </WorkerPanel>
          <WorkerPanel eyebrow="AVAILABILITY" title="On shift">
            <div className={styles.presenceGrid}>
              <button className={styles.presenceActive} type="button">
                On shift<span>Working now</span>
              </button>
              <button type="button">
                Available<span>Ready for tasks</span>
              </button>
              <button type="button">
                Away<span>Temporarily unavailable</span>
              </button>
              <button type="button">
                Offline<span>Not working</span>
              </button>
            </div>
          </WorkerPanel>
        </div>
      </OperationsShell>
    );
  return (
    <OperationsShell
      portal="worker"
      eyebrow="WORKER / TODAY"
      title="What needs doing right now?"
      description="A task-first workspace for the Spice Garden merchant team."
    >
      <div className={styles.shiftBar}>
        <div>
          <span className={styles.eyebrow}>CURRENT SHIFT</span>
          <strong>On shift · Spice Garden</strong>
        </div>
        <span className={styles.shiftStatus}>
          <i /> WORKING
        </span>
      </div>
      <div className={styles.priorityGrid}>
        <WorkerPanel eyebrow="01 / ATTENTION" title="Needs attention">
          <TaskList compact />
        </WorkerPanel>
        <WorkerPanel eyebrow="02 / STATUS" title="Today's activity">
          <div className={styles.activity}>
            <p>
              <strong>4</strong>
              <span>active tasks</span>
            </p>
            <p>
              <strong>7</strong>
              <span>orders completed</span>
            </p>
            <p>
              <strong>1</strong>
              <span>urgent exception</span>
            </p>
          </div>
        </WorkerPanel>
      </div>
      <WorkerPanel eyebrow="03 / COMPLETION" title="Recent work">
        <TaskList compact />
      </WorkerPanel>
    </OperationsShell>
  );
}
