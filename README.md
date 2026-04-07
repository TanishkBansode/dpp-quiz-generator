It turns Documents which contain MCQs into a Computer-Based test, plus it also finds the solutions for the questions.

How it does it:

Using Gemini-3-flash:
Converts PDF to text(in markdown-style format) ---> Saves it to firestore ---> Solves the questions and generates correct answer and detailed solutions. 

Then it justs displays the paper in CBT form.

/admin - Place to add the papers.
