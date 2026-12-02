package senac.tsi.physique.admin;

import java.util.*;

/** Bounded RFC4180-style parser; comma/semicolon, quoted delimiters and multiline values. */
public final class CatalogCsv {
    public static final String HEADER="codigo;nome;grupo;musculo;descricao;video;fonte;uso_confirmado";
    private CatalogCsv(){}
    public static List<CatalogInput> parse(String csv,int maxRows) {
        if(csv==null||csv.isBlank())throw new IllegalArgumentException("CSV vazio");
        csv=csv.replaceFirst("^\uFEFF","");
        String first=csv.split("\\r?\\n",2)[0];char delimiter=first.contains(";")?';':',';
        var rows=new ArrayList<List<String>>();var row=new ArrayList<String>();var cell=new StringBuilder();boolean quoted=false,closed=false;
        for(int i=0;i<csv.length();i++){
            char c=csv.charAt(i);
            if(quoted){if(c=='"'){if(i+1<csv.length()&&csv.charAt(i+1)=='"'){cell.append('"');i++;}else{quoted=false;closed=true;}}else cell.append(c);}
            else if(c==delimiter){row.add(cell.toString());cell.setLength(0);closed=false;}
            else if(c=='\n'||c=='\r'){
                if(c=='\r'&&i+1<csv.length()&&csv.charAt(i+1)=='\n')i++;
                row.add(cell.toString());cell.setLength(0);closed=false;
                if(row.stream().anyMatch(s->!s.isBlank()))rows.add(List.copyOf(row));row.clear();
                if(rows.size()>maxRows+1)throw new IllegalArgumentException("CSV excede limite de linhas");
            }else if(c=='"'&&cell.isEmpty()&&!closed)quoted=true;
            else{if(closed||c=='"')throw new IllegalArgumentException("Aspas CSV inválidas");cell.append(c);}
            if(cell.length()>1024)throw new IllegalArgumentException("Campo CSV excede limite");
        }
        if(quoted)throw new IllegalArgumentException("CSV tem aspas não fechadas");
        row.add(cell.toString());if(row.stream().anyMatch(s->!s.isBlank()))rows.add(row);
        var expected=Arrays.asList(HEADER.split(";"));
        if(rows.isEmpty()||!rows.getFirst().equals(expected))throw new IllegalArgumentException("Use o cabeçalho do modelo CSV");
        if(rows.size()<2||rows.size()>maxRows+1)throw new IllegalArgumentException("Quantidade de linhas fora do limite");
        var items=new ArrayList<CatalogInput>();
        for(int i=1;i<rows.size();i++){
            var r=rows.get(i);if(r.size()!=8)throw new IllegalArgumentException("Linha "+(i+1)+": esperadas oito colunas");
            String yes=r.get(7).strip().toLowerCase(Locale.ROOT);
            if(!Set.of("sim","true","1","não","nao","false","0","").contains(yes))throw new IllegalArgumentException("Confirmação de uso inválida na linha "+(i+1));
            items.add(new CatalogInput(r.get(0),null,r.get(1),r.get(2),r.get(3),r.get(4),r.get(5),r.get(6),Set.of("sim","true","1").contains(yes)));
        }
        return items;
    }
}
