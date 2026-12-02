package senac.tsi.physique.admin;

import java.util.*;
import senac.tsi.physique.services.YoutubeVideo;

public record CatalogInput(String codigo,Long versao,String nome,String grupo,String musculo,String descricao,String video,String fonte,boolean usoConfirmado) {
    public CatalogInput {
        codigo=clean(codigo).toLowerCase(Locale.ROOT);nome=clean(nome);grupo=clean(grupo);musculo=clean(musculo);
        descricao=clean(descricao);video=clean(video);fonte=clean(fonte);
    }
    private static String clean(String s){return s==null?"":s.strip();}
    public List<String> errors(boolean full) {
        var errors=new ArrayList<String>();
        if(!codigo.matches("[a-z0-9][a-z0-9_-]{0,63}"))errors.add("Código: use até 64 letras minúsculas, números, _ ou -");
        if(versao!=null&&versao<0)errors.add("Versão inválida");
        if(full){
            if(nome.isBlank()||nome.length()>120)errors.add("Nome obrigatório, até 120 caracteres");
            if(grupo.isBlank()||grupo.length()>100)errors.add("Grupo obrigatório, até 100 caracteres");
            if(musculo.isBlank()||musculo.length()>100)errors.add("Músculo obrigatório, até 100 caracteres");
            if(descricao.length()>500||fonte.length()>255||video.length()>255)errors.add("Descrição até 500; vídeo/fonte até 255 caracteres");
            try{YoutubeVideo.id(video);}catch(IllegalArgumentException e){errors.add("Vídeo: informe link HTTPS do YouTube");}
        }
        return errors;
    }
    public CatalogInput content(){return new CatalogInput(codigo,null,nome,grupo,musculo,descricao,video.isEmpty()?"":YoutubeVideo.canonical(video),fonte,usoConfirmado);}
}
