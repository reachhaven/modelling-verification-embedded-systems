---
title: The field today
description: Where the topics of the nine chapters stand as of December 2026, what has changed since the lecture that inspired the course, and where to read on.
---

The nine chapters teach a core that has been stable for decades, but research and practice around it have moved on since the lecture that inspired this course, given in the winter term 2015/16. This page follows the chapters and says where each topic stands as of December 2026 and where to read on. It was compiled from the sources listed at the end, all read in December 2026, so what it says about tools, competitions and positions will age.

## Designs in industrial practice (Chapters 1 and 2, and the lab)

A survey by authors from universities and companies reports industrial applications of formal methods in railways, lithography machines and cloud security, and argues that computer science curricula should include formal methods (ter Beek et al. 2024). At Amazon Web Services, model checking of designs became engineering practice: engineers reported in 2015 that since 2011 they had specified critical designs in TLA+ and checked them with TLC (Newcombe et al. 2015). Their account of 2024 spans formal and semi-formal methods (Brooker and Desai 2024). Teams across AWS now also use P, a language in which a design is a collection of communicating state machines. Its checker explores the interleavings of messages and failures, and a companion tool checks the logs of running services against the specification (P website).

TLC, the checker of the lab, now has a symbolic companion: Apalache turns a TLA+ specification into constraints for an SMT solver and checks every execution up to a chosen length (Konnov et al. 2019; Apalache website). Quint, the language of the lab, can use either checker (Quint documentation). Alloy, which describes designs in relational logic, gained mutable state and a temporal logic in version 6 (Jackson 2019; Alloy website).

Whether code conforms to its model is a research question of its own, and the replay test of the lab is one answer. A team at MongoDB tried two others with TLA+. Checking traces of the running system against the specification proved impractical for their database server, whose specification was highly abstract. Generating test cases from a specification worked well for the operational transformation algorithm of a synchronisation product (Davis et al. 2020).

## Properties, automata and temporal logic (Chapters 4 to 8)

The definitions and algorithms of these chapters have not changed, and the textbook this course follows still treats them in full (Baier and Katoen 2008). The Handbook of Model Checking surveys the whole field as it stood in 2018 (Clarke et al. 2018).

The machinery around automata has moved. Three translations, all derived from a single theorem, turn LTL into deterministic Rabin, limit-deterministic Büchi and nondeterministic Büchi automata of asymptotically optimal size (Esparza et al. 2020). For synthesis, the Handbook treats both the classical approach, which determinises automata into parity automata, and more modern approaches (Bloem et al. 2018). Strix follows the first: it turns a formula into a deterministic parity automaton and solves the game that results (Meyer et al. 2018; Strix website). The library Spot handles LTL and ω-automata with arbitrary acceptance conditions, with products, emptiness checks, determinisation and synthesis (Duret-Lutz et al. 2022; Spot website). Besides its C++ interface it offers command-line tools and Python bindings.

LTL on finite traces, LTLf, reads the formulas of Chapter 8 over finite words. Artificial intelligence took it up for goals and plans that come to an end, and it leads to automata on finite words as in Chapter 5 (De Giacomo and Vardi 2013).

## Synthesis (Chapter 9)

Chapter 9 builds a controller as a winning strategy of a game, and the Handbook chapter on graph games and reactive synthesis gives the theory for temporal-logic specifications (Bloem et al. 2018). The Reactive Synthesis Competition, SYNTCOMP, has compared synthesis tools every year since 2014. As of December 2026 it has tracks for safety specifications in the AIGER format, for LTL, for parity games and, since 2023, for LTLf (SYNTCOMP website). Its report on the editions from 2018 to 2021 ranks the tools by the number of problems they solve and by the size of their solutions (Jacobs et al. 2024).

## Time and continuous dynamics (Chapters 3 and 9)

Timed automata, clock regions and zones are settled theory, surveyed in the Handbook (Bouyer et al. 2018). UPPAAL, from Uppsala University and Aalborg University, has 5.0 as its latest stable release as of December 2026, with related tools such as UPPAAL Stratego and UPPAAL TIGA (UPPAAL website).

For hybrid systems, a survey covers reachability methods that over-approximate the reachable states with guarantees, mostly by set propagation, for linear, nonlinear and hybrid dynamics (Althoff et al. 2021). Such a method takes the set of initial states and moves it forward through the dynamics again and again, and each set it obtains contains every state that can be reached by that time. This is the over-approximation of Chapter 3, made efficient. The ARCH friendly competition compares such tools each year. As of December 2026 its page lists seven categories: piecewise constant dynamics, linear dynamics, nonlinear dynamics, neural-network control systems, stochastic models, falsification and hybrid programs, and it notes that the stochastic models category does not take part in 2026 (ARCH-COMP website). In 2025 CORA and JuliaReach entered the category for linear dynamics, and the report does not rank them because the problems are so diverse (Althoff et al. 2025). Deductive proof is the other route: the prover KeYmaera X works in differential dynamic logic, which a textbook develops from the ground up (Platzer 2018; Platzer website).

## Learning-enabled components and data (beyond the chapters)

Two developments reach past this course. To check soundly what a trained neural network does with its inputs, current methods push sets of inputs through the network, pose the question as an optimisation problem, or search, and a survey compares them (Liu et al. 2021). In its first three years, 2020 to 2022, the annual competition VNN-COMP compared tools on networks from image classification, control, reinforcement learning and autonomous systems (Brix et al. 2023). Networks that control a physical plant have their own ARCH category, where five tools were run on twelve benchmarks in 2025 (Manzanas Lopez et al. 2025).

Synthesis can also keep learning safe. A shield, synthesised from a temporal-logic specification, offers a learning agent only safe actions or corrects an action that would break the specification (Alshiekh et al. 2018), much as the controller of Chapter 9 keeps the cleaning robot to winning actions. A paper written from the formal-methods side sets out five challenges for verifying systems with learned parts, and five principles to meet them (Seshia et al. 2022). Data-driven methods verify systems whose model is unknown, from samples and with a stated confidence. The last section gives an example.

## Probabilistic model checking (Chapter 9)

PRISM analyses Markov chains in discrete and continuous time and Markov decision processes, and PRISM-games adds stochastic games (PRISM website). Storm also handles Markov automata, parametric and partially observable models, and reads the PRISM and JANI languages (Hensel et al. 2022; Storm website). An overview written for autonomous systems shows how such tools synthesise optimal strategies as well as verify, also for partially observable models and for agents that compete or cooperate (Kwiatkowska et al. 2022).

## Prof. Zamani's research since the lecture

From May 2014 to January 2019 Prof. Dr. Majid Zamani was an assistant professor in the Department of Electrical Engineering of the Technical University of Munich (CU Boulder profile), where he led the Hybrid Control Systems Group (Zamani personal page). In spring 2019 he joined the Computer Science Department of the University of Colorado Boulder as an assistant professor (CU Boulder news). As of December 2026 the university lists him as an associate professor of computer science who leads the Hybrid Control Systems (HyConSys) Lab, and his personal page also names a guest professorship in computer science at LMU Munich (CU Boulder profile; Zamani personal page; HyConSys website). This overview groups the works on his publication list since 2016 into six lines of its own choosing, each of which meets a chapter of this course (Zamani publications page).

- **Symbolic controller synthesis.** Tools build a finite abstraction of a control system and synthesise a controller on it: SCOTS for nonlinear systems (Rungger and Zamani 2016) and OmegaThreads for ω-regular objectives (Khaled and Zamani 2021). The group lists further tools of this kind (HyConSys software page). This is the method at the end of Chapter 9, with the ω-regular properties of Chapter 6 as objectives.
- **Compositional abstraction.** A grid abstraction grows exponentially with the dimension (Chapter 3). One remedy abstracts each subsystem of a network on its own, with conditions under which the parts combine into a valid abstraction of the whole (Swikir and Zamani 2019).
- **Stochastic systems.** Finite Markov decision processes serve as abstractions, and controllers are synthesised on them. A survey covers this area, including barrier certificates, compositional techniques and tools (Lavaei et al. 2022), and the tool AMYTISS runs such syntheses in parallel on processors and graphics cards (Lavaei et al. 2020). This line joins the synthesis of Chapter 9 with its probabilistic outlook.
- **Data-driven verification and synthesis.** Barrier certificates are computed from sampled trajectories of a system whose model is unknown. With enough samples the result holds with a chosen confidence and bounds the probability of staying safe from below, and the synthesis variant also yields a controller (Salamati et al. 2024). A barrier certificate plays the part of the invariant interval in the drone example of Chapter 3: it separates the initial states from the unsafe ones.
- **Security.** Approximate opacity asks whether an observer who measures with limited precision can infer a secret, and it can be checked on abstractions that preserve it (Yin et al. 2021). A paper that sets out the authors' vision argues for designing security in together with safety, using opacity and hyperproperties (Liu et al. 2022). Such requirements compare behaviours with one another, so they are not linear-time properties in the sense of Chapter 4.
- **Learning-enabled controllers.** A supervisor and a safety advisor let an unverified controller, for example one based on artificial intelligence, run in a stochastic system with a probabilistic safety guarantee (Zhong et al. 2021). Reinforcement learning for networks of stochastic systems turns objectives from the co-safe fragment of LTL into rewards through automata (Lavaei et al. 2023), which links Chapters 5 and 8 with learning.

The course is not affiliated with or endorsed by Prof. Zamani, his group or the universities named here. See [sources, credits and licence](/modelling-verification-embedded-systems/credits/).

## References

### Publications

- M. Alshiekh, R. Bloem, R. Ehlers et al., "Safe Reinforcement Learning via Shielding", *Proceedings of the AAAI Conference on Artificial Intelligence* 32(1), 2018. [doi:10.1609/aaai.v32i1.11797](https://doi.org/10.1609/aaai.v32i1.11797)
- M. Althoff, M. Forets, M. Perschl and C. Schilling, "ARCH-COMP25 Category Report: Continuous and Hybrid Systems with Linear Continuous Dynamics", *Proceedings of the 12th International Workshop on Applied Verification for Continuous and Hybrid Systems (ARCH25)*, EPiC Series in Computing 108, 2025, pp. 15-38. [doi:10.29007/z3g7](https://doi.org/10.29007/z3g7)
- M. Althoff, G. Frehse and A. Girard, "Set Propagation Techniques for Reachability Analysis", *Annual Review of Control, Robotics, and Autonomous Systems* 4, 2021, pp. 369-395. [doi:10.1146/annurev-control-071420-081941](https://doi.org/10.1146/annurev-control-071420-081941)
- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008. ISBN 978-0-262-02649-9, [record at TU Dresden](https://iccl.inf.tu-dresden.de/web/Book3004)
- M. H. ter Beek, R. Chapman, R. Cleaveland et al., "Formal Methods in Industry", *Formal Aspects of Computing* 37(1), article 7, 2024. [doi:10.1145/3689374](https://doi.org/10.1145/3689374)
- R. Bloem, K. Chatterjee and B. Jobstmann, "Graph Games and Reactive Synthesis", in E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018, pp. 921-962. [doi:10.1007/978-3-319-10575-8_27](https://doi.org/10.1007/978-3-319-10575-8_27)
- P. Bouyer, U. Fahrenberg, K. G. Larsen et al., "Model Checking Real-Time Systems", in *Handbook of Model Checking*, Springer, 2018, pp. 1001-1046. [doi:10.1007/978-3-319-10575-8_29](https://doi.org/10.1007/978-3-319-10575-8_29)
- C. Brix, M. N. Müller, S. Bak et al., "First three years of the international verification of neural networks competition (VNN-COMP)", *International Journal on Software Tools for Technology Transfer* 25(3), 2023, pp. 329-339. [doi:10.1007/s10009-023-00703-4](https://doi.org/10.1007/s10009-023-00703-4)
- M. Brooker and A. Desai, "Systems Correctness Practices at AWS: Leveraging Formal and Semi-formal Methods", *ACM Queue* 22(6), 2024, pp. 79-96. [doi:10.1145/3712057](https://doi.org/10.1145/3712057). Also published as "Systems Correctness Practices at Amazon Web Services", *Communications of the ACM*, 2025. [doi:10.1145/3729175](https://doi.org/10.1145/3729175)
- E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018. [doi:10.1007/978-3-319-10575-8](https://doi.org/10.1007/978-3-319-10575-8)
- A. J. J. Davis, M. Hirschhorn and J. Schvimer, "eXtreme Modelling in Practice", *Proceedings of the VLDB Endowment* 13(9), 2020, pp. 1346-1358. [doi:10.14778/3397230.3397233](https://doi.org/10.14778/3397230.3397233)
- G. De Giacomo and M. Y. Vardi, "Linear Temporal Logic and Linear Dynamic Logic on Finite Traces", *Proceedings of the Twenty-Third International Joint Conference on Artificial Intelligence (IJCAI)*, 2013, pp. 854-859. [ijcai.org/Abstract/13/132](https://www.ijcai.org/Abstract/13/132)
- A. Duret-Lutz, E. Renault, M. Colange et al., "From Spot 2.0 to Spot 2.10: What's New?", *Computer Aided Verification (CAV 2022)*, LNCS 13372, Springer, 2022, pp. 174-187. [doi:10.1007/978-3-031-13188-2_9](https://doi.org/10.1007/978-3-031-13188-2_9)
- J. Esparza, J. Křetínský and S. Sickert, "A Unified Translation of Linear Temporal Logic to ω-Automata", *Journal of the ACM* 67(6), 2020. [doi:10.1145/3417995](https://doi.org/10.1145/3417995)
- C. Hensel, S. Junges, J.-P. Katoen et al., "The probabilistic model checker Storm", *International Journal on Software Tools for Technology Transfer* 24(4), 2022, pp. 589-610. [doi:10.1007/s10009-021-00633-z](https://doi.org/10.1007/s10009-021-00633-z)
- D. Jackson, "Alloy: A Language and Tool for Exploring Software Designs", *Communications of the ACM* 62(9), 2019, pp. 66-76. [doi:10.1145/3338843](https://doi.org/10.1145/3338843)
- S. Jacobs, G. A. Pérez, R. Abraham et al., "The Reactive Synthesis Competition (SYNTCOMP): 2018-2021", *International Journal on Software Tools for Technology Transfer* 26(5), 2024, pp. 551-567. [doi:10.1007/s10009-024-00754-1](https://doi.org/10.1007/s10009-024-00754-1)
- M. Khaled and M. Zamani, "OmegaThreads: Symbolic Controller Design for ω-Regular Objectives", *Proceedings of the 24th International Conference on Hybrid Systems: Computation and Control (HSCC)*, ACM, 2021. [doi:10.1145/3447928.3456652](https://doi.org/10.1145/3447928.3456652)
- I. Konnov, J. Kukovec and T.-H. Tran, "TLA+ Model Checking Made Symbolic", *Proceedings of the ACM on Programming Languages* 3(OOPSLA), 2019. [doi:10.1145/3360549](https://doi.org/10.1145/3360549)
- M. Kwiatkowska, G. Norman and D. Parker, "Probabilistic Model Checking and Autonomy", *Annual Review of Control, Robotics, and Autonomous Systems* 5, 2022, pp. 385-410. [doi:10.1146/annurev-control-042820-010947](https://doi.org/10.1146/annurev-control-042820-010947)
- A. Lavaei, M. Khaled, S. Soudjani and M. Zamani, "AMYTISS: Parallelized Automated Controller Synthesis for Large-Scale Stochastic Systems", *Computer Aided Verification (CAV 2020)*, LNCS, Springer, 2020, pp. 461-474. [doi:10.1007/978-3-030-53291-8_24](https://doi.org/10.1007/978-3-030-53291-8_24)
- A. Lavaei, M. Perez, M. Kazemi et al., "Compositional Reinforcement Learning for Discrete-Time Stochastic Control Systems", *IEEE Open Journal of Control Systems* 2, 2023, pp. 425-438. [doi:10.1109/OJCSYS.2023.3329394](https://doi.org/10.1109/OJCSYS.2023.3329394)
- A. Lavaei, S. Soudjani, A. Abate and M. Zamani, "Automated verification and synthesis of stochastic hybrid systems: A survey", *Automatica* 146, 2022, article 110617. [doi:10.1016/j.automatica.2022.110617](https://doi.org/10.1016/j.automatica.2022.110617)
- C. Liu, T. Arnon, C. Lazarus et al., "Algorithms for Verifying Deep Neural Networks", *Foundations and Trends in Optimization* 4(3-4), 2021, pp. 244-404. [doi:10.1561/2400000035](https://doi.org/10.1561/2400000035)
- S. Liu, A. Trivedi, X. Yin and M. Zamani, "Secure-by-construction synthesis of cyber-physical systems", *Annual Reviews in Control* 53, 2022, pp. 30-50. [doi:10.1016/j.arcontrol.2022.03.004](https://doi.org/10.1016/j.arcontrol.2022.03.004)
- D. Manzanas Lopez, M. Althoff, L. Benet et al., "ARCH-COMP25 Category Report: Artificial Intelligence and Neural Network Control Systems (AINNCS) for Continuous and Hybrid Systems Plants", *Proceedings of the 12th International Workshop on Applied Verification for Continuous and Hybrid Systems (ARCH25)*, EPiC Series in Computing 108, 2025, pp. 71-121. [doi:10.29007/9vg6](https://doi.org/10.29007/9vg6)
- P. J. Meyer, S. Sickert and M. Luttenberger, "Strix: Explicit Reactive Synthesis Strikes Back!", *Computer Aided Verification (CAV 2018)*, LNCS, Springer, 2018, pp. 578-586. [doi:10.1007/978-3-319-96145-3_31](https://doi.org/10.1007/978-3-319-96145-3_31)
- C. Newcombe, T. Rath, F. Zhang et al., "How Amazon Web Services Uses Formal Methods", *Communications of the ACM* 58(4), 2015, pp. 66-73. [doi:10.1145/2699417](https://doi.org/10.1145/2699417)
- A. Platzer, *Logical Foundations of Cyber-Physical Systems*, Springer, 2018. [doi:10.1007/978-3-319-63588-0](https://doi.org/10.1007/978-3-319-63588-0)
- M. Rungger and M. Zamani, "SCOTS: A Tool for the Synthesis of Symbolic Controllers", *Proceedings of the 19th International Conference on Hybrid Systems: Computation and Control (HSCC)*, ACM, 2016, pp. 99-104. [doi:10.1145/2883817.2883834](https://doi.org/10.1145/2883817.2883834)
- A. Salamati, A. Lavaei, S. Soudjani and M. Zamani, "Data-driven verification and synthesis of stochastic systems via barrier certificates", *Automatica* 159, 2024, article 111323. [doi:10.1016/j.automatica.2023.111323](https://doi.org/10.1016/j.automatica.2023.111323)
- S. A. Seshia, D. Sadigh and S. S. Sastry, "Toward Verified Artificial Intelligence", *Communications of the ACM* 65(7), 2022, pp. 46-55. [doi:10.1145/3503914](https://doi.org/10.1145/3503914)
- A. Swikir and M. Zamani, "Compositional synthesis of finite abstractions for networks of systems: A small-gain approach", *Automatica* 107, 2019, pp. 551-561. [doi:10.1016/j.automatica.2019.06.021](https://doi.org/10.1016/j.automatica.2019.06.021)
- X. Yin, M. Zamani and S. Liu, "On Approximate Opacity of Cyber-Physical Systems", *IEEE Transactions on Automatic Control* 66(4), 2021, pp. 1630-1645. [doi:10.1109/TAC.2020.2998733](https://doi.org/10.1109/TAC.2020.2998733)
- B. Zhong, A. Lavaei, H. Cao et al., "Safe-visor architecture for sandboxing (AI-based) unverified controllers in stochastic cyber-physical systems", *Nonlinear Analysis: Hybrid Systems* 43, 2021, article 101110. [doi:10.1016/j.nahs.2021.101110](https://doi.org/10.1016/j.nahs.2021.101110)

### Tool, competition and group pages

All read in December 2026.

- Alloy website: [alloytools.org](https://alloytools.org/)
- Apalache website: [apalache-mc.org](https://apalache-mc.org/)
- ARCH-COMP website, the friendly competition of the ARCH workshop: [cps-vo.org/group/ARCH/FriendlyCompetition](https://cps-vo.org/group/ARCH/FriendlyCompetition)
- CU Boulder news, "New CS faculty Zamani wants to make self-driving cars safer", 24 June 2019: [colorado.edu](https://www.colorado.edu/irt/autonomous-systems/2019/06/24/new-cs-faculty-zamani-wants-make-self-driving-cars-safer)
- CU Boulder profile of Majid Zamani, Department of Computer Science: [colorado.edu/cs/majid-zamani](https://www.colorado.edu/cs/majid-zamani)
- HyConSys website, the Hybrid Control Systems Lab: [hyconsys.com](https://www.hyconsys.com/), and its software page: [hyconsys.com/software.html](https://www.hyconsys.com/software.html)
- P website: [p-org.github.io/P](https://p-org.github.io/P/)
- Platzer website on the textbook and KeYmaera X: [lfcps.org](https://lfcps.org/)
- PRISM website: [prismmodelchecker.org](https://www.prismmodelchecker.org/)
- Quint documentation, model checkers: [quint.sh/docs/model-checkers](https://quint.sh/docs/model-checkers)
- Spot website: [spot.lre.epita.fr](https://spot.lre.epita.fr/)
- Storm website: [stormchecker.org](https://www.stormchecker.org/)
- Strix website: [strix.model.in.tum.de](https://strix.model.in.tum.de/)
- SYNTCOMP website: [syntcomp.org](https://www.syntcomp.org/)
- UPPAAL website: [uppaal.org](https://uppaal.org/)
- Zamani personal page: [sites.google.com/site/zamani1362](https://sites.google.com/site/zamani1362/home)
- Zamani publications page: [sites.google.com/site/zamani1362/publications](https://sites.google.com/site/zamani1362/publications)
