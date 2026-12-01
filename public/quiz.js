// Turns <quiz-question answer="2"> blocks into clickable self-tests.
// The markup is a plain ordered list plus a <details> explanation, so a page still reads correctly without this script.

class QuizQuestion extends HTMLElement {
  connectedCallback() {
    const list = this.querySelector("ol");
    if (!list || this.dataset.ready) return;
    this.dataset.ready = "true";
    const options = list.children.length;
    const answer = Number(this.getAttribute("answer"));
    // A question without a valid answer stays plain text rather than marking every option wrong.
    if (!Number.isInteger(answer) || answer < 1 || answer > options) {
      console.warn(`quiz-question: answer="${this.getAttribute("answer")}" is not a number from 1 to ${options}, so the question stays plain text.`);
      return;
    }
    const explanation = this.querySelector("details");
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    list.after(status);

    for (const [index, item] of [...list.children].entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.append(...item.childNodes);
      item.append(button);
      button.addEventListener("click", () => {
        const correct = index + 1 === answer;
        for (const other of list.children) delete other.dataset.result;
        item.dataset.result = correct ? "correct" : "wrong";
        this.dataset.state = correct ? "correct" : "wrong";
        status.textContent = correct ? "Correct." : "Not yet. Try another answer.";
        if (correct && explanation) explanation.open = true;
        this.dispatchEvent(new CustomEvent("quiz-answer", { bubbles: true }));
      });
    }
  }
}

class QuizScore extends HTMLElement {
  connectedCallback() {
    this.setAttribute("role", "status");
    const update = () => {
      const questions = [...document.querySelectorAll("quiz-question")];
      const correct = questions.filter((question) => question.dataset.state === "correct").length;
      this.textContent = `${correct} of ${questions.length} answered correctly`;
    };
    document.addEventListener("quiz-answer", update);
    update();
  }
}

customElements.define("quiz-question", QuizQuestion);
customElements.define("quiz-score", QuizScore);
