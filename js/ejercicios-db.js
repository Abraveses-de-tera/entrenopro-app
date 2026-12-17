// =============================================================================
// CGM RENDIMIENTO · BASE DE DATOS MAESTRA DE EJERCICIOS Y PLANTILLAS (v1.0)
// Catálogo oficial de 103 ejercicios y vídeos de Carlos Graña + propios
// 100% compatible sin conexión (PWA)
// =============================================================================

(function(global) {
  'use strict';

  var EJERCICIOS_BASE = [
    { id: "crunch_abdominal_declinado", nombre: "Crunch abdominal declinado", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "crunch_abdominal_en_banco_plano", nombre: "Crunch abdominal en banco plano", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "crunch_abdominal_en_maquina", nombre: "Crunch abdominal en máquina", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "crunch_abdominal_en_polea", nombre: "Crunch abdominal en polea", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "crunch_abdominal", nombre: "Crunch abdominal", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "elevaciones_de_pierna", nombre: "Elevaciones de pierna", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "elevaciones_de_rodillas", nombre: "Elevaciones de rodillas", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "plancha_abdominal", nombre: "Plancha abdominal", grupo: "Abdomen", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "curl_antebrazo_barra_z", nombre: "Curl antebrazo barra Z", grupo: "Antebrazo", estado: "disponible", archivo: "curl antebrazo barra z.mp4", driveId: "17M9XVZG0Pp0Ozi9Yco35d5xHuj821pQw", driveUrl: "https://drive.google.com/open?id=17M9XVZG0Pp0Ozi9Yco35d5xHuj821pQw&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "extension_antebrazo_barra_z", nombre: "Extensión antebrazo barra Z", grupo: "Antebrazo", estado: "disponible", archivo: "Extensión antebrazo barra z.mp4", driveId: "1d5g5z-RDEX5f6O-_Bq5BPK3MOaF4ssCM", driveUrl: "https://drive.google.com/file/d/1d5g5z-RDEX5f6O-_Bq5BPK3MOaF4ssCM/view", youtubeId: "2-LAMcpzODU" },
    { id: "curl_arana", nombre: "Curl araña", grupo: "Bíceps", estado: "disponible", archivo: "curl araña.mp4", driveId: "1icl6z4zRHYoccMPweQFGYgoq0YfRq-3N", driveUrl: "https://drive.google.com/open?id=1icl6z4zRHYoccMPweQFGYgoq0YfRq-3N&usp=drive_copy", youtubeId: "fIWP-FRFNU0" },
    { id: "curl_bayesian_unilateral", nombre: "Curl bayesian unilateral", grupo: "Bíceps", estado: "disponible", archivo: "curl bayesian unilateral.mp4", driveId: "10bwuAY_NTbeBk_qLyhJj3AayjRoVhGqK", driveUrl: "https://drive.google.com/open?id=10bwuAY_NTbeBk_qLyhJj3AayjRoVhGqK&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_biceps_alterno", nombre: "Curl bíceps alterno", grupo: "Bíceps", estado: "disponible", archivo: "curl biceps alterno.mp4", driveId: "1WTGpMBI7Z6WIcvrotyDIvC4fVB-D4VOB", driveUrl: "https://drive.google.com/open?id=1WTGpMBI7Z6WIcvrotyDIvC4fVB-D4VOB&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_biceps_barra_z", nombre: "Curl bíceps barra Z", grupo: "Bíceps", estado: "disponible", archivo: "curl biceps barra z.mp4", driveId: "1RKWnNYtVnqxSVj4R4kme2-ahCH4-MZTT", driveUrl: "https://drive.google.com/open?id=1RKWnNYtVnqxSVj4R4kme2-ahCH4-MZTT&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_biceps_mancuerna_banco_inclinado", nombre: "Curl bíceps mancuerna banco inclinado", grupo: "Bíceps", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "curl_biceps_mancuernas", nombre: "Curl bíceps mancuernas", grupo: "Bíceps", estado: "disponible", archivo: "curl biceps mancuernas.mp4", driveId: "1MCg4138MUmVwter8Y_eZG2agjj5ahBtV", driveUrl: "https://drive.google.com/open?id=1MCg4138MUmVwter8Y_eZG2agjj5ahBtV&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_biceps_polea", nombre: "Curl bíceps polea", grupo: "Bíceps", estado: "disponible", archivo: "curl biceps polea.mp4", driveId: "1UR8m3bx52Vii23-_Z311GtNapvvXNkCl", driveUrl: "https://drive.google.com/open?id=1UR8m3bx52Vii23-_Z311GtNapvvXNkCl&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_biceps_polea_alta", nombre: "Curl bíceps polea alta", grupo: "Bíceps", estado: "disponible", archivo: "curl biceps polea alta.mp4", driveId: "1BvO-2tMbIZhEvgua8mjCcB4SJHGkwPHi", driveUrl: "https://drive.google.com/open?id=1BvO-2tMbIZhEvgua8mjCcB4SJHGkwPHi&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_concentrado", nombre: "Curl concentrado", grupo: "Bíceps", estado: "disponible", archivo: "curl concentrado.mp4", driveId: "1PC7TC7pazUl0Po8N-k_TH1qigIY8oUG5", driveUrl: "https://drive.google.com/open?id=1PC7TC7pazUl0Po8N-k_TH1qigIY8oUG5&usp=drive_copy", youtubeId: "ykJmrZ5v0Oo" },
    { id: "curl_martillo_mancuernas", nombre: "Curl martillo mancuernas", grupo: "Bíceps", estado: "disponible", archivo: "curl martillo mancuernas.mp4", driveId: "1-c1XkxDd6r5e7YUA1A9KIvJx8l6ta7XL", driveUrl: "https://drive.google.com/open?id=1-c1XkxDd6r5e7YUA1A9KIvJx8l6ta7XL&usp=drive_copy", youtubeId: "zC3nLlEvin4" },
    { id: "dominadas", nombre: "Dominadas", grupo: "Espalda", estado: "disponible", archivo: "dominadas.mp4", driveId: "1NiaC40gwttA9Z0KLBtw1NU-yVLgKesCM", driveUrl: "https://drive.google.com/open?id=1NiaC40gwttA9Z0KLBtw1NU-yVLgKesCM&usp=drive_copy", youtubeId: "eGo4IYlbE5g" },
    { id: "dominadas_asistidas", nombre: "Dominadas asistidas", grupo: "Espalda", estado: "disponible", archivo: "dominadas asistidas.mp4", driveId: "1UbjdGUwyY2exxs_oDkYYFWVU25v0BRZg", driveUrl: "https://drive.google.com/open?id=1UbjdGUwyY2exxs_oDkYYFWVU25v0BRZg&usp=drive_copy", youtubeId: "eGo4IYlbE5g" },
    { id: "encogimientos_con_barra", nombre: "Encogimientos con barra", grupo: "Espalda", estado: "disponible", archivo: "encogimientos con barra.mp4", driveId: "1qW9bv_WqBNtI5ebGsMoSB0es-gtMiKTv", driveUrl: "https://drive.google.com/open?id=1qW9bv_WqBNtI5ebGsMoSB0es-gtMiKTv&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "encogimientos_con_mancuerna", nombre: "Encogimientos con mancuerna", grupo: "Trapecio", estado: "disponible", archivo: "encogimientos con mancuernas.mp4", driveId: "1e5-meuujzgvJLUzqvS15_DMf6P1OCNlK", driveUrl: "https://drive.google.com/open?id=1e5-meuujzgvJLUzqvS15_DMf6P1OCNlK&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "jalon_agarre_abierto", nombre: "Jalón agarre abierto", grupo: "Espalda", estado: "disponible", archivo: "jalón agarre abierto.mp4", driveId: "1n-rp7Q6368GP41-AEAmgm-A5EpqXXsE0", driveUrl: "https://drive.google.com/open?id=1n-rp7Q6368GP41-AEAmgm-A5EpqXXsE0&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_agarre_cerrado", nombre: "Jalón agarre cerrado", grupo: "Espalda", estado: "disponible", archivo: "jalón agarre cerrado.mp4", driveId: "1YFIVTbfOAMUEaxcggYFS3Rq0ba3bnmMy", driveUrl: "https://drive.google.com/open?id=1YFIVTbfOAMUEaxcggYFS3Rq0ba3bnmMy&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_agarre_neutro", nombre: "Jalón agarre neutro", grupo: "Espalda", estado: "disponible", archivo: "jalón agarre neutro.mp4", driveId: "1V5rQqSYq2YX5p9qYEUPRPnavOeWfIV-b", driveUrl: "https://drive.google.com/open?id=1V5rQqSYq2YX5p9qYEUPRPnavOeWfIV-b&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_al_pecho_agarre_neutro", nombre: "Jalón al pecho agarre neutro", grupo: "Espalda", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_al_pecho_agarre_v", nombre: "Jalón al pecho agarre V", grupo: "Espalda", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_unilateral", nombre: "Jalón unilateral", grupo: "Espalda", estado: "disponible", archivo: "jalón unilateral.mp4", driveId: "12c5vUNz8uJqtEZrQp5eA75uKFxzlywO7", driveUrl: "https://drive.google.com/open?id=12c5vUNz8uJqtEZrQp5eA75uKFxzlywO7&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "jalon_unilateral_en_polea", nombre: "Jalón unilateral en polea", grupo: "Espalda", estado: "disponible", archivo: "jalón unilateral en polea.mp4", driveId: "1q8GfBzXRkEhKomab9qlXagOGS9vVq4RF", driveUrl: "https://drive.google.com/open?id=1q8GfBzXRkEhKomab9qlXagOGS9vVq4RF&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "pullover", nombre: "Pullover", grupo: "Espalda", estado: "disponible", archivo: "pullover.mp4", driveId: "1Q13asg7FNzVMbGhh4HRWKIpRo8dQEx6j", driveUrl: "https://drive.google.com/open?id=1Q13asg7FNzVMbGhh4HRWKIpRo8dQEx6j&usp=drive_copy", youtubeId: "Jb_T2B5zQ5c" },
    { id: "remo_con_barra", nombre: "Remo con barra", grupo: "Espalda", estado: "disponible", archivo: "remo con barra.mp4", driveId: "1kdK8Tac9qWiT8B8-Sbh8z3HKKaFyg_FS", driveUrl: "https://drive.google.com/open?id=1kdK8Tac9qWiT8B8-Sbh8z3HKKaFyg_FS&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "remo_con_barra_polea", nombre: "Remo con barra polea", grupo: "Espalda", estado: "disponible", archivo: "remo con barra polea.mp4", driveId: "1SaDVnrpeebHlkFLkQA6Aav11yh-uLcMA", driveUrl: "https://drive.google.com/open?id=1SaDVnrpeebHlkFLkQA6Aav11yh-uLcMA&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "remo_con_mancuerna", nombre: "Remo con mancuerna", grupo: "Espalda", estado: "disponible", archivo: "remo con mancuerna.mp4", driveId: "1qO5UKMQPL1dEqliBU5X6NqhDt2GXWVtM", driveUrl: "https://drive.google.com/open?id=1qO5UKMQPL1dEqliBU5X6NqhDt2GXWVtM&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "remo_gironda", nombre: "Remo Gironda", grupo: "Espalda", estado: "disponible", archivo: "remo gironda.mp4", driveId: "1i6WmA_rHubTCAoltn_TvmTZHR7jSrvK5", driveUrl: "https://drive.google.com/open?id=1i6WmA_rHubTCAoltn_TvmTZHR7jSrvK5&usp=drive_copy", youtubeId: "CAwf7n6Luuc" },
    { id: "elevaciones_frontales", nombre: "Elevaciones frontales", grupo: "Hombro", estado: "disponible", archivo: "elevaciones frontales.mp4", driveId: "1J3JKJmMFm73kcD07_9y_yhHexKfjMJPQ", driveUrl: "https://drive.google.com/open?id=1J3JKJmMFm73kcD07_9y_yhHexKfjMJPQ&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_frontales_apoyado_en_banco", nombre: "Elevaciones frontales apoyado en banco", grupo: "Hombro", estado: "disponible", archivo: "elevaciones frontales apoyado en banco.mp4", driveId: "1YwmD9_0NGAZtY59v1ulT-m_jb4nEzes0", driveUrl: "https://drive.google.com/open?id=1YwmD9_0NGAZtY59v1ulT-m_jb4nEzes0&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_frontales_polea", nombre: "Elevaciones frontales polea", grupo: "Hombro", estado: "disponible", archivo: "elevaciones frontales polea.mp4", driveId: "1eWgytIeRYQKQehCpdxs7V_ttHqwmjNhh", driveUrl: "https://drive.google.com/open?id=1eWgytIeRYQKQehCpdxs7V_ttHqwmjNhh&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales", nombre: "Elevaciones laterales", grupo: "Hombro", estado: "disponible", archivo: "elevaciones laterales.mp4", driveId: "1mSQ02wCZJqKmsfOlWcP2TwwEkwTZ5ADZ", driveUrl: "https://drive.google.com/open?id=1mSQ02wCZJqKmsfOlWcP2TwwEkwTZ5ADZ&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales_apoyado_en_banco", nombre: "Elevaciones laterales apoyado en banco", grupo: "Hombro", estado: "disponible", archivo: "elevaciones laterales apoyado en banco.mp4", driveId: "13JgOc98czqPD15EJ0LqB5h41TDB1_8_k", driveUrl: "https://drive.google.com/open?id=13JgOc98czqPD15EJ0LqB5h41TDB1_8_k&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales_en_maquina", nombre: "Elevaciones laterales en máquina", grupo: "Hombro", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales_en_polea", nombre: "Elevaciones laterales en polea", grupo: "Hombro", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales_polea", nombre: "Elevaciones laterales polea", grupo: "Hombro", estado: "disponible", archivo: "elevaciones laterales polea.mp4", driveId: "1MSj8mji-FT8hSAJzGrh5OXvKRlU0S-zu", driveUrl: "https://drive.google.com/open?id=1MSj8mji-FT8hSAJzGrh5OXvKRlU0S-zu&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "elevaciones_laterales_sentado", nombre: "Elevaciones laterales sentado", grupo: "Hombro", estado: "disponible", archivo: "elevaciones laterales sentado.mp4", driveId: "1sf1qnv3Z1CHiFBU6VGLL45V1x8duHvu1", driveUrl: "https://drive.google.com/open?id=1sf1qnv3Z1CHiFBU6VGLL45V1x8duHvu1&usp=drive_copy", youtubeId: "3VcKaXpzqRo" },
    { id: "facepull", nombre: "Facepull", grupo: "Hombro", estado: "disponible", archivo: "facepull.mp4", driveId: "1r_u_eFQvYn2pFvAFcw-Jlrou5irb_vPo", driveUrl: "https://drive.google.com/open?id=1r_u_eFQvYn2pFvAFcw-Jlrou5irb_vPo&usp=drive_copy", youtubeId: "rep-qVOkqgk" },
    { id: "hombro_posterior_en_polea", nombre: "Hombro posterior en polea", grupo: "Hombro", estado: "disponible", archivo: "hombro posterior en polea.mp4", driveId: "1RCYisOhiSO1CuAhjGjZqCLn6aVEVvz-1", driveUrl: "https://drive.google.com/open?id=1RCYisOhiSO1CuAhjGjZqCLn6aVEVvz-1&usp=drive_copy", youtubeId: "rep-qVOkqgk" },
    { id: "hombro_posterior_mancuerna", nombre: "Hombro posterior mancuerna", grupo: "Hombro", estado: "disponible", archivo: "hombro posterior mancuerna.mp4", driveId: "1qNXBig2UpedJ9UL49XEmB6xpa9vZylT3", driveUrl: "https://drive.google.com/open?id=1qNXBig2UpedJ9UL49XEmB6xpa9vZylT3&usp=drive_copy", youtubeId: "rep-qVOkqgk" },
    { id: "pajaros_en_maquina", nombre: "Pájaros en máquina", grupo: "Hombro", estado: "disponible", archivo: "pájaros en máquina.mp4", driveId: "1ctrI2aPxnmT8Iv3Zt37IDv9JlVBViUck", driveUrl: "https://drive.google.com/open?id=1ctrI2aPxnmT8Iv3Zt37IDv9JlVBViUck&usp=drive_copy", youtubeId: "rep-qVOkqgk" },
    { id: "press_militar_con_mancuerna", nombre: "Press militar con mancuerna", grupo: "Hombro", estado: "disponible", archivo: "press militar con mancuerna.mp4", driveId: "1ju4cvO_aA2ow8G_XmZf1rz9SVLd0Ysy9", driveUrl: "https://drive.google.com/open?id=1ju4cvO_aA2ow8G_XmZf1rz9SVLd0Ysy9&usp=drive_copy", youtubeId: "2yjwXTZQDDI" },
    { id: "aparturas_en_maquina", nombre: "Aperturas en máquina", grupo: "Pecho", estado: "disponible", archivo: "aparturas en máquina.mp4", driveId: "15jDPtfPBVpPXffkJkYJgCKiiDjyB6f_E", driveUrl: "https://drive.google.com/open?id=15jDPtfPBVpPXffkJkYJgCKiiDjyB6f_E&usp=drive_copy", youtubeId: "eozdVDA78K0" },
    { id: "aperturas_con_mancuerna", nombre: "Aperturas con mancuerna", grupo: "Pecho", estado: "disponible", archivo: "aperturas con mancuerna.mp4", driveId: "1S5uFx6S2agvW1OmgrVcEwZ7ekgsNjEIr", driveUrl: "https://drive.google.com/open?id=1S5uFx6S2agvW1OmgrVcEwZ7ekgsNjEIr&usp=drive_copy", youtubeId: "eozdVDA78K0" },
    { id: "aperturas_con_mancuerna_banco_plano", nombre: "Aperturas con mancuerna banco plano", grupo: "Pecho", estado: "disponible", archivo: "aperturas con mancuerna banco plano.mp4", driveId: "15wsrA7kdi8kSkfIIzLUYHAi3NqU-NAiu", driveUrl: "https://drive.google.com/open?id=15wsrA7kdi8kSkfIIzLUYHAi3NqU-NAiu&usp=drive_copy", youtubeId: "eozdVDA78K0" },
    { id: "contractora", nombre: "Contractora", grupo: "Pecho", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eozdVDA78K0" },
    { id: "cruces_en_polea_desde_abajo", nombre: "Cruces en polea desde abajo", grupo: "Pecho", estado: "disponible", archivo: "cruces en polea desde abajo.mp4", driveId: "1A3wybVQer98mXdyqyuWcfq2JDZRW9PFg", driveUrl: "https://drive.google.com/open?id=1A3wybVQer98mXdyqyuWcfq2JDZRW9PFg&usp=drive_copy", youtubeId: "eozdVDA78K0" },
    { id: "cruces_en_polea_desde_arriba", nombre: "Cruces en polea desde arriba", grupo: "Pecho", estado: "disponible", archivo: "cruces en polea desde arriba.mp4", driveId: "1WjfF3fuGn2hNHjaXsrtKpTudsc4QVGa4", driveUrl: "https://drive.google.com/open?id=1WjfF3fuGn2hNHjaXsrtKpTudsc4QVGa4&usp=drive_copy", youtubeId: "eozdVDA78K0" },
    { id: "flexiones", nombre: "Flexiones", grupo: "Pecho", estado: "disponible", archivo: "flexiones.mp4", driveId: "1JMajhLriYA_BV5ImIMS2cPtGhyGa9QEj", driveUrl: "https://drive.google.com/open?id=1JMajhLriYA_BV5ImIMS2cPtGhyGa9QEj&usp=drive_copy", youtubeId: "2z8JmcrW-As" },
    { id: "fondos", nombre: "Fondos", grupo: "Tríceps", estado: "disponible", archivo: "fondos .mp4", driveId: "10aC9izgYa1gf2QlWR79gw2l8SEU3tzMV", driveUrl: "https://drive.google.com/open?id=10aC9izgYa1gf2QlWR79gw2l8SEU3tzMV&usp=drive_copy", youtubeId: "2z8JmcrW-As" },
    { id: "press_banca", nombre: "Press banca", grupo: "Pecho", estado: "disponible", archivo: "press banca.mp4", driveId: "1YLmiakDKvpd3DF6C_WJU3xSNln2uLkzn", driveUrl: "https://drive.google.com/open?id=1YLmiakDKvpd3DF6C_WJU3xSNln2uLkzn&usp=drive_copy", youtubeId: "8iPEnn-ltC8" },
    { id: "press_con_mancuerna", nombre: "Press con mancuerna", grupo: "Pecho", estado: "disponible", archivo: "press con mancuerna.mp4", driveId: "1paWOHOqVy4t-cFJhVyg-DV1dCrpDFFBO", driveUrl: "https://drive.google.com/open?id=1paWOHOqVy4t-cFJhVyg-DV1dCrpDFFBO&usp=drive_copy", youtubeId: "8iPEnn-ltC8" },
    { id: "press_declinado", nombre: "Press declinado", grupo: "Pecho", estado: "disponible", archivo: "press declinado.mp4", driveId: "1EgFi42cONVEmHy89ARcIaJMW12ZpL5do", driveUrl: "https://drive.google.com/open?id=1EgFi42cONVEmHy89ARcIaJMW12ZpL5do&usp=drive_copy", youtubeId: "LfyQBUKR8SE" },
    { id: "press_inclinado_con_mancuerna", nombre: "Press inclinado con mancuerna", grupo: "Pecho", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "8iPEnn-ltC8" },
    { id: "press_inclinado_en_maquina", nombre: "Press inclinado en máquina", grupo: "Pecho", estado: "disponible", archivo: "press inclinado en máquina.mp4", driveId: "1DzIDSkiflqpHjdrfIT03jsfAonN_dVE_", driveUrl: "https://drive.google.com/open?id=1DzIDSkiflqpHjdrfIT03jsfAonN_dVE_&usp=drive_copy", youtubeId: "8iPEnn-ltC8" },
    { id: "press_plano_en_maquina", nombre: "Press plano en máquina", grupo: "Pecho", estado: "disponible", archivo: "press plano en máquina.mp4", driveId: "1aOw8-hVoMUnMAnSYxLdvIaY-DcHwaf3y", driveUrl: "https://drive.google.com/open?id=1aOw8-hVoMUnMAnSYxLdvIaY-DcHwaf3y&usp=drive_copy", youtubeId: "8iPEnn-ltC8" },
    { id: "press_sentado_en_maquina", nombre: "Press sentado en máquina", grupo: "Pecho", estado: "disponible", archivo: "press sentado en máquina.mp4", driveId: "1LkgTvLwDxmx7st5szHeX8ZqJKe5kD2hj", driveUrl: "https://drive.google.com/open?id=1LkgTvLwDxmx7st5szHeX8ZqJKe5kD2hj&usp=drive_copy", youtubeId: "8iPEnn-ltC8" },
    { id: "aduccion_en_maquina", nombre: "Aducción en máquina", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "ELOCsoDSmrg" },
    { id: "aductor_en_maquina", nombre: "Aductor en máquina", grupo: "Pierna", estado: "disponible", archivo: "aductor en máquina.mp4", driveId: "1pbJ_3pVAIqMCLb-oHnXqUODZi-n9mjaA", driveUrl: "https://drive.google.com/open?id=1pbJ_3pVAIqMCLb-oHnXqUODZi-n9mjaA&usp=drive_copy", youtubeId: "ELOCsoDSmrg" },
    { id: "extension_de_cuadriceps", nombre: "Extensión de cuádriceps", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "YyvSfVjQeL0" },
    { id: "femoral_de_pie", nombre: "Femoral de pie", grupo: "Pierna", estado: "disponible", archivo: "femoral de pie.mp4", driveId: "1uHids5bLdy8n03mMOiCaelOFPRJkrqmE", driveUrl: "https://drive.google.com/open?id=1uHids5bLdy8n03mMOiCaelOFPRJkrqmE&usp=drive_copy", youtubeId: "1Tq3QdYUuHs" },
    { id: "femoral_de_pie_en_maquina", nombre: "Femoral de pie en máquina", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "1Tq3QdYUuHs" },
    { id: "femoral_sentado", nombre: "Femoral sentado", grupo: "Pierna", estado: "disponible", archivo: "femoral sentado.mp4", driveId: "1haufRY77w3yw_bllnoV2LiES9QKblr07", driveUrl: "https://drive.google.com/open?id=1haufRY77w3yw_bllnoV2LiES9QKblr07&usp=drive_copy", youtubeId: "ELOCsoDSmrg" },
    { id: "femoral_tumbado", nombre: "Femoral tumbado", grupo: "Pierna", estado: "disponible", archivo: "femoral tumbado.mp4", driveId: "1qd8DxpUbeVpr1Pr8IjmdxFSImsItZln0", driveUrl: "https://drive.google.com/open?id=1qd8DxpUbeVpr1Pr8IjmdxFSImsItZln0&usp=drive_copy", youtubeId: "1Tq3QdYUuHs" },
    { id: "femoral_tumbado_en_maquina", nombre: "Femoral tumbado en máquina", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "1Tq3QdYUuHs" },
    { id: "gemelo_de_pie", nombre: "Gemelo de pie", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "IZxyjW7MPJQ" },
    { id: "gemelo_sentado", nombre: "Gemelo sentado", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "IZxyjW7MPJQ" },
    { id: "gemelos_en_maquina", nombre: "Gemelos en máquina", grupo: "Pierna", estado: "disponible", archivo: "gemelos en máquina.mp4", driveId: "1NfOhRDtvk0oj9dePHrbaqIEa-TW02vQc", driveUrl: "https://drive.google.com/open?id=1NfOhRDtvk0oj9dePHrbaqIEa-TW02vQc&usp=drive_copy", youtubeId: "IZxyjW7MPJQ" },
    { id: "gemelos_en_prensa", nombre: "Gemelos en prensa", grupo: "Pierna", estado: "disponible", archivo: "Gemelos en prensa.mp4", driveId: "17iXkUOxSHOy0Om2RZJdV_fDKehWqv5Q5", driveUrl: "https://drive.google.com/open?id=17iXkUOxSHOy0Om2RZJdV_fDKehWqv5Q5&usp=drive_copy", youtubeId: "IZxyjW7MPJQ" },
    { id: "hip_thrust", nombre: "Hip thrust", grupo: "Pierna", estado: "disponible", archivo: "Hip thrust.mp4", driveId: "13Fkwl6MsUk66qJMxKUYU0pIQ5GmqD8kC", driveUrl: "https://drive.google.com/open?id=13Fkwl6MsUk66qJMxKUYU0pIQ5GmqD8kC&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "patada_de_gluteo", nombre: "Patada de glúteo", grupo: "Pierna", estado: "disponible", archivo: "patada de glúteo.mp4", driveId: "1Toc9PsFcVKFTrBElJZJuKTsE2iDs47vC", driveUrl: "https://drive.google.com/open?id=1Toc9PsFcVKFTrBElJZJuKTsE2iDs47vC&usp=drive_copy", youtubeId: "1Tq3QdYUuHs" },
    { id: "patada_de_gluteo_2", nombre: "Patada de glúteo (variante)", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "eGo4IYlbE5g" },
    { id: "peso_muerto_con_barra", nombre: "Peso muerto con barra", grupo: "Espalda", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "G8l_8chR5BE" },
    { id: "peso_muerto_convencional", nombre: "Peso muerto convencional", grupo: "Pierna espalda", estado: "disponible", archivo: "peso muerto convencional.mp4", driveId: "1FYEXQZF3a5lUWZ8-eGOxABRKwX3jjqZO", driveUrl: "https://drive.google.com/open?id=1FYEXQZF3a5lUWZ8-eGOxABRKwX3jjqZO&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "peso_muerto_rumano_con_barra", nombre: "Peso muerto rumano con barra", grupo: "Pierna", estado: "disponible", archivo: "peso muerto rumano con barra.mp4", driveId: "1G7rPGGxmdjMvNoltJkdTBRZnyub_DrS4", driveUrl: "https://drive.google.com/open?id=1G7rPGGxmdjMvNoltJkdTBRZnyub_DrS4&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "prensa", nombre: "Prensa de piernas", grupo: "Pierna", estado: "disponible", archivo: "Prensa.mp4", driveId: "1OlrJPfqwNFk0wLimLIPCnJHIlThxUNcb", driveUrl: "https://drive.google.com/open?id=1OlrJPfqwNFk0wLimLIPCnJHIlThxUNcb&usp=drive_copy", youtubeId: "IZxyjW7MPJQ" },
    { id: "prensa_horizontal", nombre: "Prensa horizontal", grupo: "Pierna", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "IZxyjW7MPJQ" },
    { id: "sentadilla_bulgara_en_maquina_smith", nombre: "Sentadilla búlgara en máquina Smith", grupo: "Pierna", estado: "disponible", archivo: "sentadilla búlgara en máquina smith.mp4", driveId: "1fX1R5No13TC9_lfPYaAc8Z0TFLXhRtDt", driveUrl: "https://drive.google.com/open?id=1fX1R5No13TC9_lfPYaAc8Z0TFLXhRtDt&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "sentadilla_multipower", nombre: "Sentadilla multipower", grupo: "Pierna", estado: "disponible", archivo: "sentadilla en máquina smith.mp4", driveId: "1Wifjl5hfER675M6nVa9FYVSMGs-aZaOx", driveUrl: "https://drive.google.com/open?id=1Wifjl5hfER675M6nVa9FYVSMGs-aZaOx&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "sentadilla_hack", nombre: "Sentadilla hack", grupo: "Pierna", estado: "disponible", archivo: "sentadilla hack.mp4", driveId: "1KxyKn7Gy08wuBKZ1Wk5_W-EZ1qaF7uFz", driveUrl: "https://drive.google.com/open?id=1KxyKn7Gy08wuBKZ1Wk5_W-EZ1qaF7uFz&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "sentadilla_profunda_pies_juntos", nombre: "Sentadilla profunda pies juntos", grupo: "Pierna", estado: "disponible", archivo: "sentadilla profunda pies juntos.mp4", driveId: "1NV9fCNvNkUbzcUSxiu_YBabEYnDrfq9R", driveUrl: "https://drive.google.com/open?id=1NV9fCNvNkUbzcUSxiu_YBabEYnDrfq9R&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "sentadilla_sumo", nombre: "Sentadilla sumo", grupo: "Pierna", estado: "disponible", archivo: "sentadilla sumo.mp4", driveId: "115CmEpcVitWf2OaZsUjOUF4TStqz_lIc", driveUrl: "https://drive.google.com/open?id=115CmEpcVitWf2OaZsUjOUF4TStqz_lIc&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "sldl", nombre: "SLDL (Peso muerto piernas rígidas)", grupo: "Pierna", estado: "disponible", archivo: "SLDL.mp4", driveId: "1yCSGtwg-iwPJr_T6i9YPCN2EZMFZwtIr", driveUrl: "https://drive.google.com/open?id=1yCSGtwg-iwPJr_T6i9YPCN2EZMFZwtIr&usp=drive_copy", youtubeId: "G8l_8chR5BE" },
    { id: "zancada_en_smith", nombre: "Zancada en Smith", grupo: "Pierna", estado: "disponible", archivo: "zancada en smith.mp4", driveId: "12w8EAR9mWsR33M7OT0Ym9jipqeHH5LTC", driveUrl: "https://drive.google.com/open?id=12w8EAR9mWsR33M7OT0Ym9jipqeHH5LTC&usp=drive_copy", youtubeId: "0tn5K9NlCfo" },
    { id: "patada_de_triceps", nombre: "Patada de tríceps", grupo: "Tríceps", estado: "disponible", archivo: "patada de triceps.mp4", driveId: "16sVFC8bmoCjuRylsSLNMZy4l_1PfPmMB", driveUrl: "https://drive.google.com/open?id=16sVFC8bmoCjuRylsSLNMZy4l_1PfPmMB&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_frances", nombre: "Press francés", grupo: "Tríceps", estado: "disponible", archivo: "press francés.mp4", driveId: "1ETMwSgpRIzeIjrTxenaXuv_uRy9u0w8u", driveUrl: "https://drive.google.com/open?id=1ETMwSgpRIzeIjrTxenaXuv_uRy9u0w8u&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_frances_con_mancuerna", nombre: "Press francés con mancuerna", grupo: "Tríceps", estado: "disponible", archivo: "press francés con mancuerna.mp4", driveId: "19oWzRq0w3K9VZ6feBl-GHLX6ANpSy0L6", driveUrl: "https://drive.google.com/open?id=19oWzRq0w3K9VZ6feBl-GHLX6ANpSy0L6&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_frances_sobre_cabeza", nombre: "Press francés sobre cabeza", grupo: "Tríceps", estado: "disponible", archivo: "press frances sobre cabeza.mp4", driveId: "1rcZFecupUX6q6aWGQhz72PwOCijteXft", driveUrl: "https://drive.google.com/open?id=1rcZFecupUX6q6aWGQhz72PwOCijteXft&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_trasnuca", nombre: "Press trasnuca", grupo: "Tríceps", estado: "disponible", archivo: "Press trasnuca.mp4", driveId: "1QOPTnpEqwqT-pXl_95ICNEcXZwRMsPyw", driveUrl: "https://drive.google.com/open?id=1QOPTnpEqwqT-pXl_95ICNEcXZwRMsPyw&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_trasnuca_con_mancuerna", nombre: "Press trasnuca con mancuerna", grupo: "Tríceps", estado: "disponible", archivo: "press trasnuca con mancuerna.mp4", driveId: "1vBKNBBSmus_C030GQQiUiJIOYaVFr67N", driveUrl: "https://drive.google.com/open?id=1vBKNBBSmus_C030GQQiUiJIOYaVFr67N&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_trasnuca_con_mancuerna_a_una_mano", nombre: "Press trasnuca con mancuerna a una mano", grupo: "Tríceps", estado: "disponible", archivo: "press trasnuca con mancuerna a una mano.mp4", driveId: "1quShZgdnQ-9qsuNFFwscTOqPVWr-BHLf", driveUrl: "https://drive.google.com/open?id=1quShZgdnQ-9qsuNFFwscTOqPVWr-BHLf&usp=drive_copy", youtubeId: "2-LAMcpzODU" },
    { id: "press_triceps_fuerza", nombre: "Press tríceps fuerza", grupo: "Tríceps", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "2-LAMcpzODU" },
    { id: "triceps_en_polea_con_barra", nombre: "Tríceps en polea con barra", grupo: "Tríceps", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "2-LAMcpzODU" },
    { id: "triceps_en_polea_con_cuerda", nombre: "Tríceps en polea con cuerda", grupo: "Tríceps", estado: "rehacer", archivo: "", driveId: "", driveUrl: "", youtubeId: "2-LAMcpzODU" },
    { id: "triceps_polea_unilateral", nombre: "Tríceps polea unilateral", grupo: "Tríceps", estado: "disponible", archivo: "triceps uni lateral.mp4", driveId: "19ycspdxyqtcTGkSwmGKD538TK2iJJE1B", driveUrl: "https://drive.google.com/open?id=19ycspdxyqtcTGkSwmGKD538TK2iJJE1B&usp=drive_copy", youtubeId: "2-LAMcpzODU" }
  ];

  // Sinónimos comunes en castellano para facilitar búsquedas y matching PDF
  var SINONIMOS = {
    'pull over en polea': 'pullover',
    'pullover en polea': 'pullover',
    'pullover en polea alta': 'pullover',
    'remo dorian': 'remo con barra',
    'posterior en maquina': 'pajaros en maquina',
    'remo al menton en polea': 'facepull',
    'press inclinado': 'press inclinado en maquina',
    'aperturas': 'aperturas con mancuerna',
    'cruce de poleas': 'cruces en polea desde abajo',
    'cruces de polea': 'cruces en polea desde abajo',
    'press militar': 'press militar con mancuerna',
    'sentadilla pendular': 'sentadilla hack',
    'extensiones de cuadriceps': 'extension de cuadriceps',
    'extension cuadriceps': 'extension de cuadriceps',
    'aductor': 'aductor en maquina',
    'prensa': 'prensa de piernas',
    'prensa inclinada': 'prensa de piernas',
    'curl de biceps con mancuernas': 'curl biceps mancuernas',
    'curl con mancuernas': 'curl biceps mancuernas',
    'triceps en polea con cuerda': 'triceps en polea con cuerda',
    'curl de biceps en banco scott': 'curl arana',
    'curl banco scott': 'curl arana',
    'triceps tras nuca unilateral': 'press trasnuca con mancuerna a una mano',
    'curl martillo': 'curl martillo mancuernas'
  };

  function normalizar(texto) {
    if (!texto) return '';
    return texto.toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\.mp4/gi, '')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Obtiene la lista base + ejercicios personalizados/Excel desde Firestore sin duplicar IDs
  function obtenerListaCompleta() {
    var propios = [];
    try {
      if (Array.isArray(global.CGM_CUSTOM_EXERCISES)) {
        propios = global.CGM_CUSTOM_EXERCISES;
      } else if (global.CGM_CLIENT_STORAGE && typeof global.CGM_CLIENT_STORAGE.obtenerDatos === 'function') {
        var datosCliente = global.CGM_CLIENT_STORAGE.obtenerDatos();
        if (datosCliente && Array.isArray(datosCliente.ejerciciosNube)) {
          propios = datosCliente.ejerciciosNube;
        }
      } else if (global.ENTRENO_STORAGE && typeof global.ENTRENO_STORAGE.obtenerEjerciciosPropios === 'function') {
        propios = global.ENTRENO_STORAGE.obtenerEjerciciosPropios();
      }
    } catch (e) {}

    if (!propios || propios.length === 0) return EJERCICIOS_BASE;

    var resultado = [];
    var vistos = {};
    for (var i = 0; i < propios.length; i++) {
      var p = propios[i];
      if (!p || !p.id || vistos[p.id]) continue;
      vistos[p.id] = true;
      resultado.push(p);
    }
    for (var j = 0; j < EJERCICIOS_BASE.length; j++) {
      var b = EJERCICIOS_BASE[j];
      if (!b || !b.id || vistos[b.id]) continue;
      vistos[b.id] = true;
      resultado.push(b);
    }
    return resultado;
  }

  function buscarEjercicio(nombreOId) {
    if (!nombreOId) return null;
    var lista = obtenerListaCompleta();

    // 1. Búsqueda por ID exacto
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === nombreOId) return lista[i];
    }

    // 2. Normalización y sinónimos
    var norm = normalizar(nombreOId);
    if (SINONIMOS[norm]) {
      norm = normalizar(SINONIMOS[norm]);
    }
    for (var j = 0; j < lista.length; j++) {
      var ex = lista[j];
      if (normalizar(ex.id) === norm || normalizar(ex.nombre) === norm) {
        return ex;
      }
    }

    // 3. Subcadena
    for (var m = 0; m < lista.length; m++) {
      var cand = lista[m];
      var normCand = normalizar(cand.nombre);
      if (normCand && (norm.indexOf(normCand) !== -1 || normCand.indexOf(norm) !== -1)) {
        return cand;
      }
    }
    return null;
  }

  function obtenerGruposMusculares() {
    var lista = obtenerListaCompleta();
    var mapa = {};
    for (var i = 0; i < lista.length; i++) {
      var g = (lista[i].grupo || 'Otro').split(' ')[0];
      mapa[g] = true;
    }
    return Object.keys(mapa).sort();
  }

  // Plantillas modulares opcionales (incluyendo el Plan Oficial de Carlos Graña CGM)
  var PLANTILLAS_BASE = [
    {
      id: 'tpl_cgm_oficial_4d',
      nombre: 'Plan Oficial CGM · Frecuencia 1,5 (Carlos Graña)',
      nivel: 'Carlos Graña · 4 Días Rotativos',
      descripcion: 'Sistema oficial de 4 días de Carlos Graña (Espalda, Pecho/Hombro, Pierna y Brazos) con Top Set + Descarga −20 %, Descendentes y vídeos oficiales.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Espalda y Deltoides Posterior',
          ejercicios: [
            { id: 'd1_e1', dbId: 'pullover', nombre: 'Pull over en polea', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Movimiento controlado, estiramiento completo arriba sin doblar muñecas.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e2', dbId: 'dominadas', nombre: 'Dominadas', descansoSegs: 120, indicaciones: '1 serie con peso añadido (lastre) a 8 repeticiones + 1 serie sin peso al fallo muscular.', series: [{ tipo: 'lastre', insignia: 'CON LASTRE', repeticionesObjetivo: 8 }, { tipo: 'fallo', insignia: 'AL FALLO', repeticionesObjetivo: 'Al fallo' }] },
            { id: 'd1_e3', dbId: 'remo_con_barra', nombre: 'Remo con barra', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %) + 3.ª serie con el peso de la descarga y descendente.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 8 }] },
            { id: 'd1_e4', dbId: 'jalon_agarre_cerrado', nombre: 'Jalón agarre cerrado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. En la última serie, baja de peso al terminar y continúa (descendente).', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e5', dbId: 'remo_con_barra', nombre: 'Remo Dorian', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Agarre con palmas hacia arriba (supino), torso a 45 grados, tirando hacia la cadera.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e6', dbId: 'pajaros_en_maquina', nombre: 'Posterior en máquina', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. Pájaros en máquina. Codos alineados con los hombros.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd1_e7', dbId: 'facepull', nombre: 'Remo al mentón en polea', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. Agarre medio en polea baja, subiendo hacia el pecho/mentón.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Pecho y Hombro',
          ejercicios: [
            { id: 'd2_e1', dbId: 'press_inclinado_en_maquina', nombre: 'Press inclinado', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Banco inclinado a 30-45 grados. Saca pecho y junta escápulas.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }] },
            { id: 'd2_e2', dbId: 'aperturas_con_mancuerna', nombre: 'Aperturas', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Con mancuernas o en polea. Siente el estiramiento en el pecho al bajar.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e3', dbId: 'press_declinado', nombre: 'Press declinado', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Gran trabajo para la zona baja y media del pectoral.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 }] },
            { id: 'd2_e4', dbId: 'cruces_en_polea_desde_abajo', nombre: 'Cruce de poleas', descansoSegs: 90, indicaciones: '2 series de 12 repeticiones. Aguanta 1 segundo apretando fuerte en el centro.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e5', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 75, indicaciones: '4 series de 12 repeticiones. En la 4.ª serie, baja de peso inmediatamente al terminar y sigue sacando repeticiones.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e6', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar', descansoSegs: 120, indicaciones: '2 series de 8 repeticiones. Con barra o mancuernas. Abdomen y glúteos firmes.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'd2_e7', dbId: 'elevaciones_frontales', nombre: 'Elevaciones frontales', descansoSegs: 75, indicaciones: '2 series de 12 repeticiones. Con mancuernas o polea. Subida controlada hasta la altura de los ojos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Pierna Completa',
          ejercicios: [
            { id: 'd3_e1', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Mantén la cadera bien pegada al banco.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e2', dbId: 'extension_de_cuadriceps', nombre: 'Extensiones de cuádriceps', descansoSegs: 90, indicaciones: '3 series de 15 repeticiones. Haz una pausa de 1 segundo arriba para apretar el músculo.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd3_e3', dbId: 'sentadilla_hack', nombre: 'Sentadilla pendular', descansoSegs: 120, indicaciones: '3 series de 12 repeticiones. Si en tu gimnasio no hay péndulo, usa sentadilla Hack o Multipower.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e4', dbId: 'prensa', nombre: 'Prensa', descansoSegs: 150, indicaciones: 'Serie pesada + serie de descarga (−20 %). Baja profundo sin redondear la zona lumbar.', series: [{ tipo: 'pesada', insignia: 'SERIE PESADA', repeticionesObjetivo: 8 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 10 }] },
            { id: 'd3_e5', dbId: 'aductor_en_maquina', nombre: 'Aductor', descansoSegs: 75, indicaciones: '3 series de 15 repeticiones. En máquina de aductores, movimiento controlado.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd3_e6', dbId: 'femoral_sentado', nombre: 'Femoral sentado', descansoSegs: 90, indicaciones: '3 series de 12 repeticiones. Controla bien la subida y la bajada sin balanceos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D4', numero: 4, titulo: 'DÍA 4', nombre: 'Brazos (Bíceps y Tríceps)',
          ejercicios: [
            { id: 'd4_e1', dbId: 'curl_biceps_mancuernas', nombre: 'Curl de bíceps con mancuernas', descansoSegs: 75, indicaciones: '3 series de 12 repeticiones. Gira la muñeca hacia afuera en la parte más alta.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e2', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 75, indicaciones: '3 series de 12 repeticiones. Separa los extremos de la cuerda al final de la extensión.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e3', dbId: 'curl_arana', nombre: 'Curl de bíceps en banco Scott', descansoSegs: 75, indicaciones: '3 series de 10 repeticiones. Brazos bien apoyados en la almohadilla.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e4', dbId: 'press_trasnuca_con_mancuerna_a_una_mano', nombre: 'Tríceps tras nuca unilateral', descansoSegs: 75, indicaciones: '3 series de 10 repeticiones con cada brazo. En polea o con mancuerna por detrás de la cabeza.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e5', dbId: 'curl_martillo_mancuernas', nombre: 'Curl martillo', descansoSegs: 75, indicaciones: '2 series de 10 repeticiones. Con las palmas mirándose entre sí para dar grosor al brazo.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e6', dbId: 'fondos', nombre: 'Fondos', descansoSegs: 90, indicaciones: '2 series de 10 repeticiones. En barras paralelas o entre dos bancos.', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_torso_pierna_4d',
      nombre: 'Torso / Pierna (4 Días)',
      nivel: 'Intermedio · Hipertrofia / Fuerza',
      descripcion: 'División equilibrada en 4 sesiones semanales: Torso A, Pierna A, Torso B y Pierna B.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Torso A (Énfasis Empuje)',
          ejercicios: [
            { id: 'd1_e1', dbId: 'press_inclinado_en_maquina', nombre: 'Press inclinado en máquina', descansoSegs: 150, indicaciones: 'Top set pesado + descarga -20%', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 6 }, { tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd1_e2', dbId: 'jalon_agarre_abierto', nombre: 'Jalón agarre abierto', descansoSegs: 120, indicaciones: 'Controlando la fase excéntrica', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd1_e3', dbId: 'aperturas_con_mancuerna', nombre: 'Aperturas con mancuerna', descansoSegs: 90, indicaciones: 'Estiramiento profundo abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e4', dbId: 'remo_gironda', nombre: 'Remo Gironda', descansoSegs: 90, indicaciones: 'Pausa 1 segundo al contraer espalda', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd1_e5', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 75, indicaciones: 'Última serie descendente', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Pierna A (Cuádriceps y Glúteo)',
          ejercicios: [
            { id: 'd2_e1', dbId: 'sentadilla_hack', nombre: 'Sentadilla hack', descansoSegs: 150, indicaciones: 'Profundidad controlada sin rebotes', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd2_e2', dbId: 'peso_muerto_rumano_con_barra', nombre: 'Peso muerto rumano con barra', descansoSegs: 120, indicaciones: 'Bisagra de cadera, tensión en isquios', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd2_e3', dbId: 'prensa', nombre: 'Prensa de piernas', descansoSegs: 120, indicaciones: 'Pies medios en la plataforma', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd2_e4', dbId: 'extension_de_cuadriceps', nombre: 'Extensión de cuádriceps', descansoSegs: 75, indicaciones: 'Apretando arriba en cada repetición', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd2_e5', dbId: 'gemelos_en_prensa', nombre: 'Gemelos en prensa', descansoSegs: 60, indicaciones: 'Pausa de 2s abajo en máximo estiramiento', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Torso B (Énfasis Tracción y Brazos)',
          ejercicios: [
            { id: 'd3_e1', dbId: 'dominadas', nombre: 'Dominadas', descansoSegs: 120, indicaciones: 'Rango completo desde abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'fallo', insignia: 'FALLO', repeticionesObjetivo: 'Al fallo' }] },
            { id: 'd3_e2', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar con mancuerna', descansoSegs: 120, indicaciones: 'Espalda bien apoyada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd3_e3', dbId: 'remo_con_barra', nombre: 'Remo con barra', descansoSegs: 120, indicaciones: 'Torso estable a 45 grados', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd3_e4', dbId: 'curl_biceps_mancuernas', nombre: 'Curl bíceps mancuernas', descansoSegs: 75, indicaciones: 'Sin balanceo de tronco', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd3_e5', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 75, indicaciones: 'Abriendo la cuerda abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D4', numero: 4, titulo: 'DÍA 4', nombre: 'Pierna B (Isquios y Glúteo)',
          ejercicios: [
            { id: 'd4_e1', dbId: 'hip_thrust', nombre: 'Hip thrust', descansoSegs: 120, indicaciones: 'Bloqueo glúteo arriba 1 segundo', series: [{ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e2', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: 'Cadera pegada al banco', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'd4_e3', dbId: 'sentadilla_bulgara_en_maquina_smith', nombre: 'Sentadilla búlgara en máquina Smith', descansoSegs: 120, indicaciones: 'Enfocada en glúteo y cuádriceps', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'd4_e4', dbId: 'aductor_en_maquina', nombre: 'Aductor en máquina', descansoSegs: 75, indicaciones: 'Controlado', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'd4_e5', dbId: 'crunch_abdominal', nombre: 'Crunch abdominal', descansoSegs: 60, indicaciones: 'Flexión de columna controlada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_ppl_3d',
      nombre: 'Empuje · Tirón · Pierna (PPL 3 Días)',
      nivel: 'Todos los niveles',
      descripcion: 'Clásica división Push / Pull / Legs ideal para entrenar 3 o 6 días por semana.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Empuje (Pecho, Hombro, Tríceps)',
          ejercicios: [
            { id: 'ppl1_e1', dbId: 'press_banca', nombre: 'Press banca', descansoSegs: 150, indicaciones: 'Retracción escapular firme', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'ppl1_e2', dbId: 'press_inclinado_con_mancuerna', nombre: 'Press inclinado con mancuerna', descansoSegs: 120, indicaciones: 'Banco a 30 grados', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'ppl1_e3', dbId: 'elevaciones_laterales_polea', nombre: 'Elevaciones laterales polea', descansoSegs: 75, indicaciones: 'Tensión constante', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl1_e4', dbId: 'press_frances', nombre: 'Press francés', descansoSegs: 90, indicaciones: 'Codos fijos', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Tirón (Espalda, Posterior, Bíceps)',
          ejercicios: [
            { id: 'ppl2_e1', dbId: 'jalon_agarre_neutro', nombre: 'Jalón agarre neutro', descansoSegs: 120, indicaciones: 'Tirando con codos hacia abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'ppl2_e2', dbId: 'remo_con_mancuerna', nombre: 'Remo con mancuerna', descansoSegs: 90, indicaciones: 'Unilateral, estira bien abajo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'ppl2_e3', dbId: 'facepull', nombre: 'Facepull', descansoSegs: 75, indicaciones: 'Rotación externa al final', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl2_e4', dbId: 'curl_biceps_barra_z', nombre: 'Curl bíceps barra Z', descansoSegs: 90, indicaciones: 'Subida explosiva y bajada en 2s', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Pierna Completa',
          ejercicios: [
            { id: 'ppl3_e1', dbId: 'sentadilla_multipower', nombre: 'Sentadilla multipower', descansoSegs: 150, indicaciones: 'Control total en bajada', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 8 }] },
            { id: 'ppl3_e2', dbId: 'femoral_sentado', nombre: 'Femoral sentado', descansoSegs: 90, indicaciones: 'Rango completo', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'ppl3_e3', dbId: 'extension_de_cuadriceps', nombre: 'Extensión de cuádriceps', descansoSegs: 90, indicaciones: 'Controlado', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'ppl3_e4', dbId: 'gemelos_en_maquina', nombre: 'Gemelos en máquina', descansoSegs: 60, indicaciones: 'Máxima flexión y extensión', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    },
    {
      id: 'tpl_fullbody_3d',
      nombre: 'Full Body (Cuerpo Completo 3 Días)',
      nivel: 'Principiante / Frecuencia 3',
      descripcion: 'Entrena todo el cuerpo en cada sesión con alta eficiencia semanal.',
      dias: [
        {
          id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Full Body A',
          ejercicios: [
            { id: 'fb1_e1', dbId: 'prensa', nombre: 'Prensa de piernas', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb1_e2', dbId: 'press_plano_en_maquina', nombre: 'Press plano en máquina', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb1_e3', dbId: 'jalon_agarre_abierto', nombre: 'Jalón agarre abierto', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb1_e4', dbId: 'elevaciones_laterales', nombre: 'Elevaciones laterales', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] },
            { id: 'fb1_e5', dbId: 'plancha_abdominal', nombre: 'Plancha abdominal', descansoSegs: 60, indicaciones: 'Aguantar 45-60 segundos', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 45 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 45 }] }
          ]
        },
        {
          id: 'D2', numero: 2, titulo: 'DÍA 2', nombre: 'Full Body B',
          ejercicios: [
            { id: 'fb2_e1', dbId: 'peso_muerto_rumano_con_barra', nombre: 'Peso muerto rumano con barra', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb2_e2', dbId: 'press_militar_con_mancuerna', nombre: 'Press militar con mancuerna', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb2_e3', dbId: 'remo_gironda', nombre: 'Remo Gironda', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb2_e4', dbId: 'curl_biceps_mancuernas', nombre: 'Curl bíceps mancuernas', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb2_e5', dbId: 'triceps_en_polea_con_cuerda', nombre: 'Tríceps en polea con cuerda', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] }
          ]
        },
        {
          id: 'D3', numero: 3, titulo: 'DÍA 3', nombre: 'Full Body C',
          ejercicios: [
            { id: 'fb3_e1', dbId: 'sentadilla_hack', nombre: 'Sentadilla hack', descansoSegs: 120, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }] },
            { id: 'fb3_e2', dbId: 'femoral_tumbado', nombre: 'Femoral tumbado', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e3', dbId: 'cruces_en_polea_desde_arriba', nombre: 'Cruces en polea desde arriba', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e4', dbId: 'pullover', nombre: 'Pullover', descansoSegs: 90, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }] },
            { id: 'fb3_e5', dbId: 'gemelos_en_prensa', nombre: 'Gemelos en prensa', descansoSegs: 60, indicaciones: '', series: [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 15 }] }
          ]
        }
      ]
    }
  ];

  global.ENTRENO_DB = {
    listaBase: EJERCICIOS_BASE,
    sinonimos: SINONIMOS,
    obtenerLista: obtenerListaCompleta,
    buscar: buscarEjercicio,
    normalizar: normalizar,
    grupos: obtenerGruposMusculares,
    plantillas: PLANTILLAS_BASE
  };

  // Alias de compatibilidad para el parser PDF
  global.CGM_BASE_DATOS_EJERCICIOS = {
    get lista() { return obtenerListaCompleta(); },
    buscar: buscarEjercicio,
    normalizar: normalizar
  };

})(typeof window !== 'undefined' ? window : this);
