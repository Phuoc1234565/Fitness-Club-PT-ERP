import { Controller, Get } from '@nestjs/common';
import { Database } from './db';

@Controller('public/catalog')
export class PublicCatalogController {
  constructor(private readonly db:Database) {}

  @Get()
  async get(){
    const branches=await this.db.branch.findMany({
      where:{plans:{some:{publicListing:true}}},orderBy:{name:'asc'},
      select:{id:true,name:true,plans:{where:{publicListing:true},orderBy:{price:'asc'},select:{
        id:true,name:true,kind:true,sessions:true,months:true,price:true,currency:true,chain:true,doorAccess:true,groupAccess:true
      }}}
    });
    return {branches};
  }
}
